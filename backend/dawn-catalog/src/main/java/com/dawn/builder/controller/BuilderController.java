package com.dawn.builder.controller;

import com.dawn.builder.entity.BuildTemplate;
import com.dawn.builder.service.BuildCommandService;
import com.dawn.builder.service.BuildQueryService;
import com.dawn.builder.service.CompatibilityEngine;
import com.dawn.common.exception.wrapper.ResourceNotFoundException;
import com.dawn.common.security.AuthorizationConstants;
import com.dawn.common.utils.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/builder")
@RequiredArgsConstructor
public class BuilderController {

    private final CompatibilityEngine engine;
    private final BuildQueryService buildQueryService;
    private final BuildCommandService buildCommandService;

    @PostMapping("/validate")
    public CompatibilityEngine.Result validate(@RequestBody Map<String, Map<String, Object>> body) {
        Map<String, Map<String, Object>> specs = body.containsKey("slots")
                ? unchecked(body.get("slots"))
                : body;
        return engine.validate(specs);
    }

    @GetMapping("/templates")
    public List<BuildTemplate> templates() {
        return buildQueryService.findAllTemplates();
    }

    @GetMapping("/templates/{id}")
    public BuildTemplate template(@PathVariable Long id) {
        return buildQueryService.findTemplateById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Template not found: " + id));
    }

    @PostMapping("/templates")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public BuildTemplate create(@RequestBody BuildTemplate t) {
        t.setId(null);
        t.setCreatedBy(SecurityUtils.getCurrentUserId());
        return buildCommandService.saveTemplate(t);
    }

    @PutMapping("/templates/{id}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public BuildTemplate update(@PathVariable Long id, @RequestBody BuildTemplate t) {
        BuildTemplate existing = template(id);
        existing.setName(t.getName());
        existing.setDescription(t.getDescription());
        existing.setThumbnailUrl(t.getThumbnailUrl());
        existing.setStatus(t.getStatus());
        return buildCommandService.saveTemplate(existing);
    }

    @DeleteMapping("/templates/{id}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public void delete(@PathVariable Long id) {
        buildCommandService.deleteTemplate(id);
    }

    private static Map<String, Map<String, Object>> unchecked(Object o) {
        Map<String, Map<String, Object>> result = new LinkedHashMap<>();
        if (o instanceof Map<?, ?> outer) {
            for (Map.Entry<?, ?> entry : outer.entrySet()) {
                if (entry.getKey() instanceof String key && entry.getValue() instanceof Map<?, ?> inner) {
                    Map<String, Object> slotMap = new LinkedHashMap<>();
                    for (Map.Entry<?, ?> innerEntry : inner.entrySet()) {
                        if (innerEntry.getKey() instanceof String innerKey) {
                            slotMap.put(innerKey, innerEntry.getValue());
                        }
                    }
                    result.put(key, slotMap);
                }
            }
        }
        return result;
    }
}
