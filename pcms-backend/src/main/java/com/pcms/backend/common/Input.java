package com.pcms.backend.common;

import java.time.DateTimeException;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.math.BigDecimal;

public abstract class Input {
    protected static void check(boolean ok,String message){
        if(!ok)throw new IllegalArgumentException(message);
    }
    public static String text(JsonNode d,String field){
        String s=d.path(field).asText("").strip();
        check(!s.isEmpty() && s.length()<=2000,"Vui lòng điền đầy đủ các trường bắt buộc.");
        return s;
    }
    protected static BigDecimal decimal(JsonNode d,String key){
        try{
            var v=new BigDecimal(text(d,key));
            check(v.signum()>=0 && v.scale()<=6 && v.scale()>=0 && v.precision()-v.scale()<=14,"Số không hợp lệ hoặc vượt quá 6 chữ số thập phân.");
            return v;
        }catch(NumberFormatException e){throw new IllegalArgumentException("Giá trị số không hợp lệ.");}
    }
    public static int integer(JsonNode d,String field){
        try{
            return decimal(d,field).intValueExact();
        }catch(ArithmeticException e){
            throw new IllegalArgumentException("Cần nhập số nguyên hợp lệ.");
        }
    }
    protected static Integer optional(JsonNode d,String key){
        return d.path(key).asText("").isBlank()?null:integer(d,key);
    }
    protected static LocalDate date(JsonNode d,String key){
        try{
            return LocalDate.parse(text(d,key));
        }catch(DateTimeException ex){
            throw new IllegalArgumentException("Ngày không hợp lệ.");
        }
    }
    protected static LocalDate today(){
        return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    }
}
