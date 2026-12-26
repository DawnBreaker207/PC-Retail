package com.dawn.builder.service;

import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class CompatibilityEngineTest {

    private final CompatibilityEngine engine = new CompatibilityEngine();

    private Map<String, Map<String, Object>> baseValidBuild() {
        Map<String, Map<String, Object>> build = new HashMap<>();
        build.put("CPU", Map.of("socket", "AM5", "tdp", 105, "includesCooler", true));
        build.put("MAINBOARD", Map.of(
                "socket", "AM5",
                "ramType", "DDR5",
                "supportedSpeeds", List.of(5200, 6000),
                "formFactor", "ATX",
                "slotCount", 4,
                "m2Slots", 2,
                "sataSlots", 4));
        build.put("RAM", Map.of("ramType", "DDR5", "speed", 6000.0, "sticks", 2));
        build.put("GPU", Map.of("tdp", 250, "length", 300));
        build.put("PSU", Map.of("wattage", 750, "formFactor", "ATX"));
        build.put("CASE", Map.of(
                "maxGpuLength", 360,
                "maxCoolerHeight", 165,
                "maxRadiatorSize", 360,
                "supportedFormFactors", List.of("ATX", "MATX"),
                "supportedPsuFormFactors", List.of("ATX")));
        build.put("STORAGE", Map.of("interface", "NVMe M.2", "count", 1));
        return build;
    }

    @Test
    void validBuildPassesAndNormalizesNumericRamSpeed() {
        CompatibilityEngine.Result result = engine.validate(baseValidBuild());

        assertThat(result.valid()).isTrue();
        assertThat(result.errors()).isEmpty();
        assertThat(result.warnings()).isEmpty();
    }

    @Test
    void formFactorAndPsuFormFactorEmitErrorSeverity() {
        Map<String, Map<String, Object>> build = baseValidBuild();
        build.put("CASE", Map.of(
                "maxGpuLength", 360,
                "supportedFormFactors", List.of("ITX"),
                "supportedPsuFormFactors", List.of("SFX")));

        CompatibilityEngine.Result result = engine.validate(build);

        assertThat(result.valid()).isFalse();
        assertThat(result.errors())
                .anySatisfy(i -> {
                    assertThat(i.code()).isEqualTo("FORM_FACTOR");
                    assertThat(i.severity()).isEqualTo("ERROR");
                })
                .anySatisfy(i -> {
                    assertThat(i.code()).isEqualTo("PSU_FORM_FACTOR");
                    assertThat(i.severity()).isEqualTo("ERROR");
                });
    }

    @Test
    void detectsRadiatorClearanceAndStorageSlotOverflow() {
        Map<String, Map<String, Object>> build = baseValidBuild();
        build.put("COOLER", Map.of("radiatorSize", 420));
        build.put("STORAGE", Map.of("interface", "NVMe M.2", "count", 3));

        CompatibilityEngine.Result result = engine.validate(build);

        assertThat(result.valid()).isFalse();
        assertThat(result.errors())
                .extracting(CompatibilityEngine.Issue::code)
                .contains("RADIATOR_CLEARANCE", "STORAGE_M2_SLOTS");
    }

    @Test
    void warnsWhenCpuDoesNotIncludeCoolerAndNoCoolerSelected() {
        Map<String, Map<String, Object>> build = baseValidBuild();
        build.put("CPU", Map.of("socket", "AM5", "tdp", 170, "includesCooler", false));

        CompatibilityEngine.Result result = engine.validate(build);

        assertThat(result.valid()).isTrue();
        assertThat(result.warnings())
                .extracting(CompatibilityEngine.Issue::code)
                .contains("COOLER_REQUIRED_WARNING");
    }
}
