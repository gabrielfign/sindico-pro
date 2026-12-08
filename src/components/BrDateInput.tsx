"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import { brToISO, isoToBR, maskDateBRInput } from "@/lib/formatDate";

interface BrDateInputProps {
  id?: string;
  value: string; // YYYY-MM-DD ou ""
  onChange: (iso: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

/**
 * Campo de data no padrão brasileiro (DD/MM/AAAA).
 * Guarda o valor interno em YYYY-MM-DD.
 * Só notifica o pai após interação do usuário (não limpa prazo no mount).
 */
const BrDateInput = forwardRef<HTMLInputElement, BrDateInputProps>(
  function BrDateInput(
    {
      id,
      value,
      onChange,
      required,
      disabled,
      className = "",
      placeholder = "DD/MM/AAAA",
    },
    ref
  ) {
    const [display, setDisplay] = useState(() => (value ? isoToBR(value) : ""));
    const [invalid, setInvalid] = useState(false);
    const touchedRef = useRef(false);

    useEffect(() => {
      // Sincroniza do pai → tela, sem disparar onChange
      if (!touchedRef.current) {
        setDisplay(value ? isoToBR(value) : "");
        setInvalid(false);
      }
    }, [value]);

    const commitFromUser = (text: string) => {
      touchedRef.current = true;
      const masked = maskDateBRInput(text);
      setDisplay(masked);

      if (masked.length === 0) {
        setInvalid(false);
        onChange("");
        return;
      }

      if (masked.length < 10) {
        setInvalid(true);
        // Não limpa o valor do pai enquanto a digitação está incompleta
        return;
      }

      const iso = brToISO(masked);
      if (!iso) {
        setInvalid(true);
        return;
      }

      setInvalid(false);
      onChange(iso);
      touchedRef.current = false; // volta a aceitar sync do pai
    };

    return (
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        value={display}
        onChange={(e) => commitFromUser(e.target.value)}
        onBlur={() => {
          touchedRef.current = false;
          if (!display) {
            setInvalid(false);
            // Re-sincroniza se o pai ainda tiver valor e o usuário deixou vazio sem querer
            if (value) setDisplay(isoToBR(value));
            return;
          }
          if (display.length < 10) {
            setInvalid(true);
            if (value) setDisplay(isoToBR(value));
            return;
          }
          if (!brToISO(display)) {
            setInvalid(true);
            if (value) setDisplay(isoToBR(value));
          }
        }}
        className={`${className} ${
          invalid ? "border-red-300 focus:border-red-400 focus:ring-red-400/20" : ""
        }`}
        aria-invalid={invalid || undefined}
      />
    );
  }
);

export default BrDateInput;
