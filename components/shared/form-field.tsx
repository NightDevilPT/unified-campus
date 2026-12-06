import type { ReactNode } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import type { ApiError } from "@/lib/services/response/types";

type ControlProps = { id: string; name: string; "aria-invalid": boolean };

type FormFieldProps = {
  name: string; // the field name the server uses in `error.details`
  label: string;
  error?: ApiError | null; // the error of the call; this field shows the message that has its name
  description?: string;
  children: (control: ControlProps) => ReactNode; // the control: Input, Select, Combobox, Textarea...
};

// Label, control and error message for one field. The control is passed as a function, so any
// control works and gets the props it needs:
//
//   <FormField name="email" label="Email" error={login.error}>
//     {(control) => <Input {...control} value={email} onChange={...} />}
//   </FormField>
const FormField = ({ name, label, error, description, children }: FormFieldProps) => {
  const message = error?.details?.find((d) => d.field === name)?.message;
  return (
    <Field data-invalid={!!message}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      {children({ id: name, name, "aria-invalid": !!message })}
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{message}</FieldError>
    </Field>
  );
};

export default FormField;
