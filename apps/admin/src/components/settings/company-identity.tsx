import { Button, Card, Field, Input, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { AppSetting } from "@/lib/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Banknote,
  Building2,
  FileBadge,
  Landmark,
  Palette,
  Save,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

/**
 * Company & Legal Identity editor.
 *
 * Everything an operator must publish about the legal entity — registered name,
 * tax identifiers, addresses, statutory officers, support contacts, brand marks
 * and document policy — lives here. These values were previously hardcoded in
 * two source files with placeholder registration numbers and invented officer
 * names; they now flow from `AppSetting` rows into generated invoices and
 * labels, outbound email, the storefront footer and every legal page.
 *
 * The API normalises and format-checks each section on save (see
 * `apps/api/src/settings/company.config.ts`) and returns 400 with a list of
 * human-readable problems, which are surfaced as toasts. Sections are saved
 * independently so a partially-completed profile can be filled in over time.
 */

// ── Mirrors of the API shapes (apps/api/src/settings/company.config.ts) ──

type PostalAddress = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

type Identity = {
  brand: string;
  legalName: string;
  cin: string;
  gstin: string;
  pan: string;
  tan: string;
  udyamNumber: string;
  incorporationDate: string;
  registeredAddress: PostalAddress;
  operationalAddress: PostalAddress;
  jurisdiction: string;
  placeOfSupplyState: string;
};

type Contacts = {
  supportEmail: string;
  legalEmail: string;
  privacyEmail: string;
  grievanceEmail: string;
  nodalEmail: string;
  dpoEmail: string;
  sellerSupportEmail: string;
  customerCarePhone: string;
  customerCareHours: string;
  website: string;
};

type Banking = {
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch: string;
  upiId: string;
  swift: string;
};

type Officer = { name: string; designation: string; email: string; phone: string };
type Officers = { grievanceOfficer: Officer; nodalOfficer: Officer; dpo: Officer };

type Brand = {
  logoFullUrl: string;
  logoMarkUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  signatory: string;
  sealText: string;
};

type DocPolicy = {
  returnPolicy: string;
  warranty: string;
  declaration: string;
  footerNotes: string[];
  numberSeries: string;
  defaultTaxRatePct: number;
};

const EMPTY_ADDRESS: PostalAddress = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
};
const EMPTY_OFFICER: Officer = { name: "", designation: "", email: "", phone: "" };

const DEFAULTS = {
  company_identity: {
    brand: "CogniBazaar",
    legalName: "",
    cin: "",
    gstin: "",
    pan: "",
    tan: "",
    udyamNumber: "",
    incorporationDate: "",
    registeredAddress: EMPTY_ADDRESS,
    operationalAddress: EMPTY_ADDRESS,
    jurisdiction: "",
    placeOfSupplyState: "",
  } as Identity,
  company_banking: {
    accountName: "",
    accountNumber: "",
    ifsc: "",
    bankName: "",
    branch: "",
    upiId: "",
    swift: "",
  } as Banking,
  company_contacts: {
    supportEmail: "",
    legalEmail: "",
    privacyEmail: "",
    grievanceEmail: "",
    nodalEmail: "",
    dpoEmail: "",
    sellerSupportEmail: "",
    customerCarePhone: "",
    customerCareHours: "",
    website: "",
  } as Contacts,
  company_officers: {
    grievanceOfficer: { ...EMPTY_OFFICER, designation: "Grievance Officer" },
    nodalOfficer: { ...EMPTY_OFFICER, designation: "Nodal Officer — Consumer Protection" },
    dpo: { ...EMPTY_OFFICER, designation: "Data Protection Officer" },
  } as Officers,
  company_brand: {
    logoFullUrl: "",
    logoMarkUrl: "",
    logoDarkUrl: "",
    faviconUrl: "",
    primaryColor: "#4f46e5",
    accentColor: "#f59e0b",
    signatory: "Authorised Signatory",
    sealText: "VERIFIED",
  } as Brand,
  document_policy: {
    returnPolicy: "",
    warranty: "",
    declaration: "",
    footerNotes: [],
    numberSeries: String(new Date().getFullYear()),
    defaultTaxRatePct: 18,
  } as DocPolicy,
};

function settingValue<T>(settings: AppSetting[], key: keyof typeof DEFAULTS): T {
  const row = settings.find((s) => s.key === key);
  return { ...(DEFAULTS[key] as object), ...((row?.value ?? {}) as object) } as T;
}

// ── Section scaffold ─────────────────────────────────────────────────────────

function Section({
  icon,
  title,
  description,
  dirty,
  saving,
  onSave,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  children: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-4">
            {icon}
          </span>
          <div>
            <h3 className="font-display text-sm font-bold">{title}</h3>
            <p className="mt-0.5 max-w-prose text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        <Button size="sm" onClick={onSave} disabled={!dirty || saving}>
          <Save className="size-4" />
          {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </Button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

function AddressFields({
  value,
  onChange,
}: {
  value: PostalAddress;
  onChange: (patch: Partial<PostalAddress>) => void;
}) {
  return (
    <>
      <Field label="Address line 1">
        <Input value={value.line1} onChange={(e) => onChange({ line1: e.target.value })} />
      </Field>
      <Field label="Address line 2">
        <Input value={value.line2} onChange={(e) => onChange({ line2: e.target.value })} />
      </Field>
      <Field label="City">
        <Input value={value.city} onChange={(e) => onChange({ city: e.target.value })} />
      </Field>
      <Field label="State / province">
        <Input value={value.state} onChange={(e) => onChange({ state: e.target.value })} />
      </Field>
      <Field label="Postal code">
        <Input
          value={value.postalCode}
          onChange={(e) => onChange({ postalCode: e.target.value })}
        />
      </Field>
      <Field label="Country">
        <Input value={value.country} onChange={(e) => onChange({ country: e.target.value })} />
      </Field>
    </>
  );
}

function OfficerFields({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: Officer;
  onChange: (patch: Partial<Officer>) => void;
}) {
  return (
    <div className="sm:col-span-2">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <Input value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
        </Field>
        <Field label="Designation">
          <Input
            value={value.designation}
            onChange={(e) => onChange({ designation: e.target.value })}
          />
        </Field>
        <Field label="Email">
          <Input
            type="email"
            value={value.email}
            onChange={(e) => onChange({ email: e.target.value })}
          />
        </Field>
        <Field label="Phone" hint="E.164 format, e.g. +918041234567">
          <Input value={value.phone} onChange={(e) => onChange({ phone: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}

// ── Editor ───────────────────────────────────────────────────────────────────

export function CompanyIdentitySettings({ settings }: { settings: AppSetting[] }) {
  const qc = useQueryClient();
  const toast = useToast();

  const [identity, setIdentity] = useState<Identity>(() =>
    settingValue(settings, "company_identity"),
  );
  const [banking, setBanking] = useState<Banking>(() => settingValue(settings, "company_banking"));
  const [contacts, setContacts] = useState<Contacts>(() =>
    settingValue(settings, "company_contacts"),
  );
  const [officers, setOfficers] = useState<Officers>(() =>
    settingValue(settings, "company_officers"),
  );
  const [brand, setBrand] = useState<Brand>(() => settingValue(settings, "company_brand"));
  const [docs, setDocs] = useState<DocPolicy>(() => settingValue(settings, "document_policy"));

  // Re-seed the forms whenever the server copy changes (initial load, or another
  // administrator saving in a different tab). Local edits are intentionally
  // discarded — the server is the source of truth.
  useEffect(() => {
    setIdentity(settingValue(settings, "company_identity"));
    setBanking(settingValue(settings, "company_banking"));
    setContacts(settingValue(settings, "company_contacts"));
    setOfficers(settingValue(settings, "company_officers"));
    setBrand(settingValue(settings, "company_brand"));
    setDocs(settingValue(settings, "document_policy"));
  }, [settings]);

  const [savingKey, setSavingKey] = useState<string | null>(null);

  const saveMut = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) => api.updateSetting(key, value),
    onSuccess: () => {
      toast.success("Company details saved. Invoices, emails and legal pages now use them.");
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e: unknown) => {
      // The API returns a list of format problems (bad GSTIN, non-E.164 phone…).
      const detail =
        e instanceof ApiError ? e.message : "Couldn't save. Are you still signed in as admin?";
      toast.error(detail);
    },
    onSettled: () => setSavingKey(null),
  });

  const save = (key: string, value: unknown) => {
    setSavingKey(key);
    saveMut.mutate({ key, value });
  };

  const dirty = (key: keyof typeof DEFAULTS, local: unknown) =>
    JSON.stringify(local) !== JSON.stringify(settingValue(settings, key));

  return (
    <div className="space-y-4">
      <Section
        icon={<Building2 />}
        title="Legal entity"
        description="The registered company behind the marketplace. Printed on every tax invoice, shipping label and policy page — leave a field blank rather than guessing."
        dirty={dirty("company_identity", identity)}
        saving={savingKey === "company_identity"}
        onSave={() => save("company_identity", identity)}
      >
        <Field label="Trading / brand name">
          <Input
            value={identity.brand}
            onChange={(e) => setIdentity({ ...identity, brand: e.target.value })}
          />
        </Field>
        <Field label="Registered legal name">
          <Input
            value={identity.legalName}
            onChange={(e) => setIdentity({ ...identity, legalName: e.target.value })}
            placeholder="Example Technologies Private Limited"
          />
        </Field>
        <Field label="CIN" hint="21 characters, e.g. U47912KA2026PTC000000">
          <Input
            value={identity.cin}
            onChange={(e) => setIdentity({ ...identity, cin: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="GSTIN" hint="15 characters. Must match the place of supply state.">
          <Input
            value={identity.gstin}
            onChange={(e) => setIdentity({ ...identity, gstin: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="PAN" hint="10 characters, e.g. AAACC0000A">
          <Input
            value={identity.pan}
            onChange={(e) => setIdentity({ ...identity, pan: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="TAN" hint="10 characters, e.g. BLRC12345F">
          <Input
            value={identity.tan}
            onChange={(e) => setIdentity({ ...identity, tan: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Udyam / MSME number" hint="e.g. UDYAM-TG-01-1234567">
          <Input
            value={identity.udyamNumber}
            onChange={(e) =>
              setIdentity({ ...identity, udyamNumber: e.target.value.toUpperCase() })
            }
          />
        </Field>
        <Field label="Date of incorporation">
          <Input
            type="date"
            value={identity.incorporationDate}
            onChange={(e) => setIdentity({ ...identity, incorporationDate: e.target.value })}
          />
        </Field>
        <Field
          label="Place of supply state"
          hint="Decides CGST+SGST (intra-state) vs IGST (inter-state) on invoices."
        >
          <Input
            value={identity.placeOfSupplyState}
            onChange={(e) => setIdentity({ ...identity, placeOfSupplyState: e.target.value })}
          />
        </Field>
        <Field label="Jurisdiction" hint="Courts named in the terms of service.">
          <Input
            value={identity.jurisdiction}
            onChange={(e) => setIdentity({ ...identity, jurisdiction: e.target.value })}
          />
        </Field>

        <p className="sm:col-span-2 text-xs font-semibold text-foreground">Registered address</p>
        <AddressFields
          value={identity.registeredAddress}
          onChange={(patch) =>
            setIdentity({
              ...identity,
              registeredAddress: { ...identity.registeredAddress, ...patch },
            })
          }
        />

        <p className="sm:col-span-2 text-xs font-semibold text-foreground">
          Operational address
          <span className="ml-1 font-normal text-muted-foreground">
            — leave blank to reuse the registered address
          </span>
        </p>
        <AddressFields
          value={identity.operationalAddress}
          onChange={(patch) =>
            setIdentity({
              ...identity,
              operationalAddress: { ...identity.operationalAddress, ...patch },
            })
          }
        />
      </Section>

      <Section
        icon={<Banknote />}
        title="Bank & payment details"
        description="Printed under the totals on invoices so a business customer can pay by transfer. Leave blank to omit the payment block entirely."
        dirty={dirty("company_banking", banking)}
        saving={savingKey === "company_banking"}
        onSave={() => save("company_banking", banking)}
      >
        <Field label="Account holder name" hint="Defaults to the registered legal name.">
          <Input
            value={banking.accountName}
            onChange={(e) => setBanking({ ...banking, accountName: e.target.value })}
          />
        </Field>
        <Field label="Bank name">
          <Input
            value={banking.bankName}
            onChange={(e) => setBanking({ ...banking, bankName: e.target.value })}
          />
        </Field>
        <Field label="Account number" hint="6-20 digits. Requires an IFSC.">
          <Input
            value={banking.accountNumber}
            onChange={(e) => setBanking({ ...banking, accountNumber: e.target.value })}
          />
        </Field>
        <Field label="IFSC" hint="11 characters with '0' in position 5, e.g. HDFC0001234">
          <Input
            value={banking.ifsc}
            onChange={(e) => setBanking({ ...banking, ifsc: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Branch">
          <Input
            value={banking.branch}
            onChange={(e) => setBanking({ ...banking, branch: e.target.value })}
          />
        </Field>
        <Field label="UPI ID" hint="name@bank">
          <Input
            value={banking.upiId}
            onChange={(e) => setBanking({ ...banking, upiId: e.target.value })}
          />
        </Field>
        <Field label="SWIFT / BIC" hint="8 or 11 characters, for international transfers.">
          <Input
            value={banking.swift}
            onChange={(e) => setBanking({ ...banking, swift: e.target.value.toUpperCase() })}
          />
        </Field>
      </Section>

      <Section
        icon={<Landmark />}
        title="Contact channels"
        description="Published on the storefront footer, help centre and legal pages. Blank channels are hidden rather than shown empty."
        dirty={dirty("company_contacts", contacts)}
        saving={savingKey === "company_contacts"}
        onSave={() => save("company_contacts", contacts)}
      >
        <Field label="Support email">
          <Input
            type="email"
            value={contacts.supportEmail}
            onChange={(e) => setContacts({ ...contacts, supportEmail: e.target.value })}
          />
        </Field>
        <Field label="Seller support email">
          <Input
            type="email"
            value={contacts.sellerSupportEmail}
            onChange={(e) => setContacts({ ...contacts, sellerSupportEmail: e.target.value })}
          />
        </Field>
        <Field label="Legal email">
          <Input
            type="email"
            value={contacts.legalEmail}
            onChange={(e) => setContacts({ ...contacts, legalEmail: e.target.value })}
          />
        </Field>
        <Field label="Privacy email">
          <Input
            type="email"
            value={contacts.privacyEmail}
            onChange={(e) => setContacts({ ...contacts, privacyEmail: e.target.value })}
          />
        </Field>
        <Field label="Grievance email">
          <Input
            type="email"
            value={contacts.grievanceEmail}
            onChange={(e) => setContacts({ ...contacts, grievanceEmail: e.target.value })}
          />
        </Field>
        <Field label="Nodal officer email">
          <Input
            type="email"
            value={contacts.nodalEmail}
            onChange={(e) => setContacts({ ...contacts, nodalEmail: e.target.value })}
          />
        </Field>
        <Field label="Data protection email">
          <Input
            type="email"
            value={contacts.dpoEmail}
            onChange={(e) => setContacts({ ...contacts, dpoEmail: e.target.value })}
          />
        </Field>
        <Field label="Customer care phone" hint="E.164 format, e.g. +918041234567">
          <Input
            value={contacts.customerCarePhone}
            onChange={(e) => setContacts({ ...contacts, customerCarePhone: e.target.value })}
          />
        </Field>
        <Field label="Customer care hours">
          <Input
            value={contacts.customerCareHours}
            onChange={(e) => setContacts({ ...contacts, customerCareHours: e.target.value })}
            placeholder="Mon–Sat, 9:00–21:00 IST"
          />
        </Field>
        <Field label="Website">
          <Input
            value={contacts.website}
            onChange={(e) => setContacts({ ...contacts, website: e.target.value })}
            placeholder="https://example.com"
          />
        </Field>
      </Section>

      <Section
        icon={<UserRoundCheck />}
        title="Statutory officers"
        description="Named individuals a marketplace is legally required to publish. Use real, reachable people — these appear on public grievance and privacy pages."
        dirty={dirty("company_officers", officers)}
        saving={savingKey === "company_officers"}
        onSave={() => save("company_officers", officers)}
      >
        <OfficerFields
          label="Grievance Officer"
          hint="Required of intermediaries by India's IT Rules 2021."
          value={officers.grievanceOfficer}
          onChange={(patch) =>
            setOfficers({
              ...officers,
              grievanceOfficer: { ...officers.grievanceOfficer, ...patch },
            })
          }
        />
        <OfficerFields
          label="Nodal Officer"
          hint="Consumer Protection (E-Commerce) Rules 2020 point of contact."
          value={officers.nodalOfficer}
          onChange={(patch) =>
            setOfficers({ ...officers, nodalOfficer: { ...officers.nodalOfficer, ...patch } })
          }
        />
        <OfficerFields
          label="Data Protection Officer"
          hint="GDPR Article 37 and India's DPDP Act contact for data-subject requests."
          value={officers.dpo}
          onChange={(patch) => setOfficers({ ...officers, dpo: { ...officers.dpo, ...patch } })}
        />
      </Section>

      <Section
        icon={<Palette />}
        title="Brand marks & signature"
        description="Used on generated PDFs and email templates. Logo URLs must be publicly reachable — the document renderer fetches them server-side."
        dirty={dirty("company_brand", brand)}
        saving={savingKey === "company_brand"}
        onSave={() => save("company_brand", brand)}
      >
        <Field label="Full logo URL">
          <Input
            value={brand.logoFullUrl}
            onChange={(e) => setBrand({ ...brand, logoFullUrl: e.target.value })}
          />
        </Field>
        <Field label="Logo mark URL" hint="Square icon, used where space is tight.">
          <Input
            value={brand.logoMarkUrl}
            onChange={(e) => setBrand({ ...brand, logoMarkUrl: e.target.value })}
          />
        </Field>
        <Field label="Dark-background logo URL">
          <Input
            value={brand.logoDarkUrl}
            onChange={(e) => setBrand({ ...brand, logoDarkUrl: e.target.value })}
          />
        </Field>
        <Field label="Favicon URL">
          <Input
            value={brand.faviconUrl}
            onChange={(e) => setBrand({ ...brand, faviconUrl: e.target.value })}
          />
        </Field>
        <Field label="Primary colour" hint="Hex, e.g. #4f46e5">
          <div className="flex gap-2">
            <Input
              value={brand.primaryColor}
              onChange={(e) => setBrand({ ...brand, primaryColor: e.target.value })}
            />
            <span
              aria-hidden
              className="size-10 shrink-0 rounded-xl border border-border"
              style={{ background: brand.primaryColor }}
            />
          </div>
        </Field>
        <Field label="Accent colour" hint="Hex, e.g. #f59e0b">
          <div className="flex gap-2">
            <Input
              value={brand.accentColor}
              onChange={(e) => setBrand({ ...brand, accentColor: e.target.value })}
            />
            <span
              aria-hidden
              className="size-10 shrink-0 rounded-xl border border-border"
              style={{ background: brand.accentColor }}
            />
          </div>
        </Field>
        <Field label="Signatory line" hint="Printed above the signature rule on documents.">
          <Input
            value={brand.signatory}
            onChange={(e) => setBrand({ ...brand, signatory: e.target.value })}
          />
        </Field>
        <Field label="Seal text" hint="Inside the verification seal. 16 characters maximum.">
          <Input
            maxLength={16}
            value={brand.sealText}
            onChange={(e) => setBrand({ ...brand, sealText: e.target.value })}
          />
        </Field>
      </Section>

      <Section
        icon={<FileBadge />}
        title="Document policy"
        description="Return and warranty wording, footer notes and numbering for generated invoices, labels and certificates."
        dirty={dirty("document_policy", docs)}
        saving={savingKey === "document_policy"}
        onSave={() => save("document_policy", docs)}
      >
        <Field label="Return policy" hint="One line, e.g. “7-day easy returns”.">
          <Input
            value={docs.returnPolicy}
            onChange={(e) => setDocs({ ...docs, returnPolicy: e.target.value })}
          />
        </Field>
        <Field label="Warranty wording">
          <Input
            value={docs.warranty}
            onChange={(e) => setDocs({ ...docs, warranty: e.target.value })}
            placeholder="Manufacturer warranty applies"
          />
        </Field>
        <Field
          label="Number series"
          hint='Financial-year label in document numbers, e.g. "2026" or "2026-27".'
        >
          <Input
            value={docs.numberSeries}
            onChange={(e) => setDocs({ ...docs, numberSeries: e.target.value })}
          />
        </Field>
        <Field
          label="Default tax rate (%)"
          hint="Applied when an invoice carries no explicit rate."
        >
          <Input
            type="number"
            min={0}
            max={100}
            value={String(docs.defaultTaxRatePct)}
            onChange={(e) => setDocs({ ...docs, defaultTaxRatePct: Number(e.target.value) })}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="Footer notes"
            hint="One per line. At most 6 fit across the bottom of a document."
          >
            <Textarea
              rows={4}
              value={docs.footerNotes.join("\n")}
              onChange={(e) =>
                setDocs({
                  ...docs,
                  footerNotes: e.target.value
                    .split("\n")
                    .map((l) => l.trim())
                    .filter(Boolean),
                })
              }
            />
          </Field>
        </div>
      </Section>

      <Card className="flex items-start gap-3 border-primary/30 bg-primary/5 p-4">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-xs text-muted-foreground">
          <strong className="text-foreground">Some fields fill themselves in.</strong> A GSTIN
          encodes the state of registration and the holder's PAN, so entering one populates the
          place of supply, the PAN and the registered state when those are blank — and saving is
          rejected if a value you typed contradicts the GSTIN. Jurisdiction defaults to the
          registered city and state.
          <br />
          <br />
          These details are the single source of truth for the whole platform. Saving here updates
          generated invoices and shipping labels, outbound email, the storefront footer, the help
          centre and every legal page — no redeploy required. Storefront pages refresh within an
          hour; documents already issued keep the details that were in force when they were created.
        </p>
      </Card>
    </div>
  );
}
