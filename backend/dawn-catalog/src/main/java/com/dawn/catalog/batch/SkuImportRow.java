package com.dawn.catalog.batch;

import com.alibaba.excel.annotation.ExcelProperty;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class SkuImportRow {

    @ExcelProperty("SKU Code")
    private String skuCode;

    @ExcelProperty("Group ID")
    private String groupId;

    @ExcelProperty("Barcode")
    private String barcode;

    @ExcelProperty("Name")
    private String name;

    @ExcelProperty("Category")
    private String categoryName;

    @ExcelProperty("Brand")
    private String brandName;

    @ExcelProperty("Price")
    private BigDecimal price;

    @ExcelProperty("Cost Price")
    private BigDecimal costPrice;

    @ExcelProperty("Compare At Price")
    private BigDecimal compareAtPrice;

    @ExcelProperty("Warranty Months")
    private Integer warrantyMonths;

    @ExcelProperty("Weight Grams")
    private Integer weightGrams;

    @ExcelProperty("Description")
    private String description;

    @ExcelProperty("Specs")
    private String specsJson;

    @ExcelProperty("Image URLs")
    private String imageUrlsJson;

    @ExcelProperty("Attributes")
    private String attributesJson;
}
