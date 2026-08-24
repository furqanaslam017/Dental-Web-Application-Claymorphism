import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { signRecordUpload, saveRecordFile } from "@/lib/records.functions";
import { UploadCloud, Loader2 } from "lucide-react";
import { toast } from "sonner";

const KINDS = [
  { value: "xray", label: "X-ray" },
  { value: "report", label: "Report" },
  { value: "photo", label: "Photo" },
  { value: "other", label: "Other" },
] as const;

type Kind = (typeof KINDS)[number]["value"];

export function RecordUploader({ patientId, onUploaded }: { patientId: string; onUploaded: () => void }) {
  const signFn = useServerFn(signRecordUpload);
  const saveFn = useServerFn(saveRecordFile);
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>("xray");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      toast.error("Please keep files under 15 MB");
      return;
    }
    setBusy(true);
    try {
      const ticket = await signFn({ data: { patientId } });
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", ticket.apiKey);
      form.append("timestamp", String(ticket.timestamp));
      form.append("folder", ticket.folder);
      form.append("signature", ticket.signature);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${ticket.cloudName}/auto/upload`, {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed");

      await saveFn({
        data: {
          patient_id: patientId,
          kind,
          title: title.trim() || file.name,
          url: json.secure_url as string,
          public_id: (json.public_id as string) ?? null,
          resource_type: (json.resource_type as string) ?? null,
          mime_type: file.type || null,
          bytes: typeof json.bytes === "number" ? json.bytes : file.size,
        },
      });
      setTitle("");
      if (inputRef.current) inputRef.current.value = "";
      toast.success("File uploaded to your records");
      onUploaded();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl clay-sm p-5">
      <div className="flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => setKind(k.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${kind === k.value ? "bg-primary text-primary-foreground" : "clay-sm text-foreground/70"}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Label (e.g. Panoramic X-ray, Jan 2026)"
          maxLength={160}
          className="flex-1 rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
          {busy ? "Uploading…" : "Upload file"}
        </button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">PDF or image, up to 15 MB. Stored securely on Cloudinary.</p>
    </div>
  );
}
