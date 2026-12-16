import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import * as Slider from "@radix-ui/react-slider";
import * as Switch from "@radix-ui/react-switch";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost" | "danger";
}) {
  return (
    <button
      type={type}
      className={cn(
        "press inline-flex min-h-11 items-center justify-center rounded-control px-4 text-sm font-medium disabled:opacity-40",
        variant === "primary" && "bg-accent text-accent-fg",
        variant === "outline" && "border border-line bg-elev text-fg",
        variant === "ghost" && "bg-transparent text-fg",
        variant === "danger" && "border border-line bg-transparent text-warn",
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm text-muted">{label}</span>
      <input
        className="h-11 rounded-control border border-line bg-elev px-3 text-base text-fg outline-none"
        {...props}
      />
    </label>
  );
}

export function Area({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm text-muted">{label}</span>
      <textarea
        className="min-h-24 rounded-control border border-line bg-elev px-3 py-3 text-base text-fg outline-none"
        {...props}
      />
    </label>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-2">
      <span className="flex flex-col gap-1">
        <span className="text-sm">{label}</span>
        {hint ? <span className="text-sm text-muted">{hint}</span> : null}
      </span>
      <Switch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-7 w-11 shrink-0 rounded-full bg-inset transition-colors data-[state=checked]:bg-accent"
        aria-label={label}
      >
        <Switch.Thumb className="block size-5 translate-x-1 rounded-full bg-fg transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-fg" />
      </Switch.Root>
    </label>
  );
}

export function ToneSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Slider.Root
        value={[value]}
        max={100}
        step={1}
        onValueChange={([next]) => onChange(next ?? value)}
        className="relative flex h-11 w-full touch-none items-center"
        aria-label="Tone"
      >
        <Slider.Track className="relative h-1 grow rounded-full bg-inset">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb className="block size-5 rounded-full border border-line bg-fg" />
      </Slider.Root>
      <div className="flex justify-between text-sm text-muted">
        <span>Calm and steady</span>
        <span>Blunt</span>
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-1 rounded-control bg-inset p-1">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={cn(
              "press min-h-11 rounded-[0.6rem] px-2 text-sm",
              active ? "bg-elev text-fg" : "text-muted",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-10 flex flex-col gap-4">
      <h2 className="font-serif text-2xl tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
