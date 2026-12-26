package com.dawn.builder.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class CompatibilityEngine {

    public record Issue(String slot, String code, String severity, String message) {
    }

    public record Result(boolean valid, List<Issue> errors, List<Issue> warnings) {
    }

    private static final List<String> REQUIRED = List.of("CPU", "MAINBOARD", "RAM", "GPU", "PSU", "CASE", "STORAGE");

    public Result validate(Map<String, Map<String, Object>> specsBySlot) {
        List<Issue> errors = new ArrayList<>();
        List<Issue> warnings = new ArrayList<>();
        if (specsBySlot == null || specsBySlot.isEmpty()) {
            return new Result(false, List.of(new Issue("*", "EMPTY_BUILD", "ERROR", "Build trống")), warnings);
        }
        // 0. Required slots
        for (String s : REQUIRED) {
            if (!specsBySlot.containsKey(s)) {
                errors.add(new Issue(s, "MISSING_SLOT", "ERROR", "Thiếu slot bắt buộc: " + s));
            }
        }
        Map<String, Object> cpu = specsBySlot.get("CPU");
        Map<String, Object> board = specsBySlot.get("MAINBOARD");
        Map<String, Object> ram = specsBySlot.get("RAM");
        Map<String, Object> psu = specsBySlot.get("PSU");
        Map<String, Object> gpu = specsBySlot.get("GPU");
        Map<String, Object> pcCase = specsBySlot.get("CASE");
        Map<String, Object> cooler = specsBySlot.get("COOLER");
        Map<String, Object> storage = specsBySlot.get("STORAGE");

        // 1. Socket CPU == Mainboard
        checkEq(cpu, board, "socket", "CPU", "MAINBOARD", "SOCKET_MISMATCH", errors);
        // 2. RAM type == Mainboard ramType
        checkEq(ram, board, "ramType", "RAM", "MAINBOARD", "RAM_TYPE_MISMATCH", errors);
        // 3. RAM speed support (WARNING)
        checkIn(ram, board, "speed", "supportedSpeeds", "RAM", "RAM_SPEED_UNSUPPORTED", "WARNING", warnings);
        // 4. Cooler socket support
        if (cpu != null && cooler != null) {
            Object socket = cpu.get("socket");
            Object supported = cooler.get("supportedSockets");
            if (socket != null && supported instanceof List<?> list && !containsNormalized(list, socket)) {
                errors.add(new Issue("COOLER", "COOLER_SOCKET", "ERROR", "Cooler không hỗ trợ socket " + socket));
            }
        }
        // 5. PSU wattage (TDP + 20% margin)
        if (psu != null) {
            double tdp = num(cpu, "tdp") + num(gpu, "tdp") + 100;
            double wattage = num(psu, "wattage");
            if (wattage > 0 && wattage < tdp * 1.2) {
                errors.add(new Issue("PSU", "PSU_WATTAGE", "ERROR", "PSU yếu: cần >=" + Math.round(tdp * 1.2) + "W"));
            }
        }
        // 6. GPU clearance
        checkLte(gpu, pcCase, "length", "maxGpuLength", "GPU", "GPU_CLEARANCE", errors);
        // 7. Cooler height clearance
        checkLte(cooler, pcCase, "height", "maxCoolerHeight", "COOLER", "COOLER_CLEARANCE", errors);
        // 8. Mainboard formFactor in Case
        checkIn(board, pcCase, "formFactor", "supportedFormFactors", "MAINBOARD", "FORM_FACTOR", "ERROR", errors);
        // 9. PSU formFactor in Case
        checkIn(psu, pcCase, "formFactor", "supportedPsuFormFactors", "PSU", "PSU_FORM_FACTOR", "ERROR", errors);
        // 10. RAM slots capacity
        if (ram != null && board != null) {
            double sticks = num(ram, "sticks");
            double slots = num(board, "slotCount");
            if (sticks > 0 && slots > 0 && sticks > slots) {
                errors.add(new Issue("RAM", "RAM_SLOTS", "ERROR", "Quá số khe RAM"));
            }
        }
        // 11. AIO Radiator size vs Case max radiator clearance
        checkLte(cooler, pcCase, "radiatorSize", "maxRadiatorSize", "COOLER", "RADIATOR_CLEARANCE", errors);
        // 12. Storage M.2 / SATA slots on Mainboard
        if (storage != null && board != null) {
            Object ifaceObj = val(storage, "interface");
            double count = num(storage, "count");
            if (count <= 0) {
                count = 1;
            }
            if (ifaceObj != null) {
                String iface = ifaceObj.toString().trim().toUpperCase();
                if (iface.contains("M.2") || iface.contains("NVME")) {
                    double m2Slots = num(board, "m2Slots");
                    if (m2Slots > 0 && count > m2Slots) {
                        errors.add(new Issue("STORAGE", "STORAGE_M2_SLOTS", "ERROR",
                                "Quá số khe M.2/NVMe: cần " + Math.round(count) + ", mainboard có " + Math.round(m2Slots)));
                    }
                } else if (iface.contains("SATA")) {
                    double sataSlots = num(board, "sataSlots");
                    if (sataSlots > 0 && count > sataSlots) {
                        errors.add(new Issue("STORAGE", "STORAGE_SATA_SLOTS", "ERROR",
                                "Quá số cổng SATA: cần " + Math.round(count) + ", mainboard có " + Math.round(sataSlots)));
                    }
                }
            }
        }
        // 13. Warn when CPU has no bundled cooler and no COOLER slot is selected
        if (cpu != null && cooler == null && Boolean.FALSE.equals(val(cpu, "includesCooler"))) {
            warnings.add(new Issue("COOLER", "COOLER_REQUIRED_WARNING", "WARNING",
                    "CPU này không kèm tản nhiệt hộp, bạn nên chọn thêm tản nhiệt (COOLER)"));
        }
        return new Result(errors.isEmpty(), errors, warnings);
    }

    private static Object val(Map<String, Object> m, String k) {
        return m == null ? null : m.get(k);
    }

    private static double num(Map<String, Object> m, String k) {
        Object v = val(m, k);
        if (v instanceof Number n) {
            return n.doubleValue();
        }
        try {
            return v == null ? 0 : Double.parseDouble(v.toString());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static String normalizeValue(Object v) {
        if (v instanceof Number n) {
            double d = n.doubleValue();
            if (d == Math.rint(d)) {
                return String.valueOf((long) d);
            }
            return String.valueOf(d);
        }
        String s = v.toString().trim();
        try {
            double d = Double.parseDouble(s);
            if (d == Math.rint(d)) {
                return String.valueOf((long) d);
            }
        } catch (NumberFormatException ignored) {
            // Keep string representation for non-numeric values
        }
        return s;
    }

    private static boolean containsNormalized(List<?> list, Object target) {
        String normTarget = normalizeValue(target);
        for (Object item : list) {
            if (item != null && normalizeValue(item).equalsIgnoreCase(normTarget)) {
                return true;
            }
        }
        return false;
    }

    private void checkEq(Map<String, Object> a, Map<String, Object> b, String key,
                         String slotA, String slotB, String code, List<Issue> errors) {
        Object va = val(a, key);
        Object vb = val(b, key);
        if (va != null && vb != null && !normalizeValue(va).equalsIgnoreCase(normalizeValue(vb))) {
            errors.add(new Issue(slotA, code, "ERROR",
                    slotA + "." + key + "=" + va + " != " + slotB + "." + key + "=" + vb));
        }
    }

    private void checkIn(Map<String, Object> item, Map<String, Object> holder, String key, String allowedKey,
                         String slot, String code, String severity, List<Issue> out) {
        Object v = val(item, key);
        Object allowed = val(holder, allowedKey);
        if (v != null && allowed instanceof List<?> list && !containsNormalized(list, v)) {
            out.add(new Issue(slot, code, severity, slot + "." + key + "=" + v + " không được hỗ trợ"));
        }
    }

    private void checkLte(Map<String, Object> item, Map<String, Object> holder, String key, String maxKey,
                          String slot, String code, List<Issue> errors) {
        double v = num(item, key);
        double max = num(holder, maxKey);
        if (v > 0 && max > 0 && v > max) {
            errors.add(new Issue(slot, code, "ERROR", slot + " quá khổ: " + v + " > " + max));
        }
    }
}
