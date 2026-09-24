"use client";
import { useState } from "react";
import type { InputHTMLAttributes } from "react";
import { IconEye, IconEyeOff } from "@/components/Icons";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { className?: string };

/**
 * Password input with a show/hide toggle. Typing a password blind is the most common
 * cause of failed sign-ins, especially on phones, which is most of this audience.
 * The toggle is a real button so it's keyboard-reachable and announced to screen readers.
 */
export function PasswordField({ className = "", ...rest }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...rest}
        type={visible ? "text" : "password"}
        className={`w-full pr-11 ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        title={visible ? "Hide password" : "Show password"}
        className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-muted rounded-lg"
      >
        {visible ? <IconEyeOff width={18} height={18} /> : <IconEye width={18} height={18} />}
      </button>
    </div>
  );
}
