import type { FormEventHandler, ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type FormPanelProps = {
  title: string;
  description?: string;
  formId: string; // buttons in `actions` use it as `form={formId}`, so they submit this form wherever they sit
  onSubmit?: FormEventHandler<HTMLFormElement>;
  children: ReactNode; // the fields
  actions?: ReactNode; // the buttons: under the fields on a page, in the footer of a dialog
  footer?: ReactNode; // a short note or link under everything
  dialog?: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    className?: string;
  }; // set to show it as a dialog
};

// One form layout for a full page and for a dialog.
//
//   <FormPanel title="Add Tenant Admin" description="Northfield Academy" formId="add-admin" onSubmit={submit}
//     dialog={{ open, onOpenChange: setOpen }}
//     actions={<><Button variant="outline" onClick={close}>Cancel</Button><Button type="submit" form="add-admin">Add admin</Button></>}>
//     <FormField ...>{(control) => <Input {...control} />}</FormField>
//   </FormPanel>
//
// Without `dialog` it is a narrow centred column (sign in, forgot password).
const FormPanel = ({
  title,
  description,
  formId,
  onSubmit,
  children,
  actions,
  footer,
  dialog,
}: FormPanelProps) => {
  const form = (
    <form id={formId} onSubmit={onSubmit} noValidate>
      <FieldGroup className="gap-5">{children}</FieldGroup>
    </form>
  );

  if (!dialog) {
    return (
      <div className="flex w-full max-w-[380px] flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {description && (
            <p className="mt-1 text-muted-foreground">{description}</p>
          )}
        </div>
        {form}
        {actions && <div className="flex flex-col gap-2">{actions}</div>}
        {footer && (
          <div className="text-center text-xs text-muted-foreground">
            {footer}
          </div>
        )}
      </div>
    );
  }

  return (
    <Dialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[calc(100dvh-4rem)] w-full flex-col gap-0 p-0 sm:max-w-[560px]",
          dialog.className,
        )}
      >
        <DialogHeader className="flex-none gap-0.5 border-b px-6 py-5 pr-12">
          <DialogTitle className="text-lg font-bold">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-4 px-6 py-5">
            {form}
            {footer && (
              <div className="text-xs text-muted-foreground">{footer}</div>
            )}
          </div>
        </ScrollArea>
        {actions && (
          <div className="flex flex-none justify-end gap-2 border-t px-6 py-3.5">
            {actions}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default FormPanel;
