package com.sulai.portfolio;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ContactRequest(
        @NotBlank(message = "Please enter your name.") @Size(max = 80, message = "Name is too long.") String name,
        @NotBlank(message = "Please enter your email.") @Email(message = "That email address doesn't look right.") @Size(max = 120) String email,
        @NotBlank(message = "Please write a message.") @Size(max = 2000, message = "Message must be under 2000 characters.") String message
) {}
