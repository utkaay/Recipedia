import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email("Enter a valid email address."));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name."),
    email: emailSchema,
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine(
    function (values) {
      return values.password === values.confirmPassword;
    },
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    }
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine(
    function (values) {
      return values.newPassword === values.confirmPassword;
    },
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    }
  );

export const verificationCodeSchema = z
  .string()
  .regex(/^[0-9]{6}$/, "Enter the six-digit code.");

export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine(
    function (values) {
      return values.newPassword === values.confirmPassword;
    },
    { message: "Passwords do not match.", path: ["confirmPassword"] }
  );
