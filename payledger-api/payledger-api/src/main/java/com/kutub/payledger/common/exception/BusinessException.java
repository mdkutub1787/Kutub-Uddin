package com.kutub.payledger.common.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Domain exception representing a rule violation (e.g., insufficient balance, duplicate key).
 */
@Getter
public class BusinessException extends RuntimeException {

    private final HttpStatus status;

    public BusinessException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }

    public BusinessException(String message) {
        this(message, HttpStatus.BAD_REQUEST);
    }
}
