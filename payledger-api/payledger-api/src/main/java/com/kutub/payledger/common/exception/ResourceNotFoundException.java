package com.kutub.payledger.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when a requested domain entity does not exist.
 */
public class ResourceNotFoundException extends BusinessException {

    public ResourceNotFoundException(String message) {
        super(message, HttpStatus.NOT_FOUND);
    }
}
