"use client";

import { useState, type FormEvent } from "react";
import { Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const TYPES = ["School", "College", "Tuition or coaching", "Other"];

const FIELDS = [
  { id: "name", label: "Your name", type: "text", autoComplete: "name" },
  {
    id: "institution",
    label: "Institution name",
    type: "text",
    autoComplete: "organization",
  },
  { id: "email", label: "Email", type: "email", autoComplete: "email" },
  { id: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
];

const Contact = () => {
  const [type, setType] = useState<string | null>(null);

  // The message is not sent anywhere yet: there is no contact API.
  const onSubmit = (event: FormEvent) => event.preventDefault();

  return (
    <section id="contact" className="scroll-mt-20 border-t px-6 py-20">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-12 rounded-3xl border bg-linear-to-br from-primary/10 to-background p-8 md:p-12">
        <div className="flex min-w-[280px] flex-1 basis-[380px] flex-col gap-5">
          <div>
            <div className="text-xs font-bold tracking-widest text-primary">
              CONTACT US
            </div>
            <h2 className="mt-2 text-3xl leading-tight font-bold">
              Bring your institution onto Unified-Campus.
            </h2>
            <p className="mt-3 max-w-md text-muted-foreground">
              Tell us about your institution. We set everything up and send you
              its web address.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 text-sm text-muted-foreground">
            <span className="flex items-center gap-2.5">
              <Mail className="size-4 text-primary" />
              support@unifiedcampus.example
            </span>
            <span className="flex items-center gap-2.5">
              <Phone className="size-4 text-primary" />
              +00 000 000 0000
            </span>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="flex min-w-[280px] flex-1 basis-[440px] flex-col gap-4 rounded-2xl border bg-card p-7"
        >
          <div>
            <h3 className="text-lg font-bold">Send us a message</h3>
            <p className="text-sm text-muted-foreground">
              We reply within one working day.
            </p>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.id} className="flex flex-col gap-1.5">
                <Label htmlFor={f.id} className="font-semibold">
                  {f.label}
                </Label>
                <Input
                  id={f.id}
                  name={f.id}
                  type={f.type}
                  autoComplete={f.autoComplete}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type" className="font-semibold">
              Institution type
            </Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="type" className="w-full">
                <SelectValue placeholder="Choose one" />
              </SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="message" className="font-semibold">
              How can we help?
            </Label>
            <Textarea
              id="message"
              name="message"
              rows={4}
              placeholder="Tell us about your institution and the modules you need"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              We only use these details to reply to you.
            </span>
            <Button type="submit" size="lg" className="h-10">
              <Mail data-icon="inline-start" />
              Send message
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default Contact;
