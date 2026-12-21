import mongoose, { Schema, Document, Model } from "mongoose";
import { softDelete } from "@/lib/soft-delete";

export type CaseStatus =
  // Legacy enum members — kept so old rows still validate.
  | "Open" | "Closed" | "Escalated" | "Pending" | "Dismissed"
  // New litigation-team vocabulary preferred by the create / detail UIs.
  | "Disposal" | "Withdrawn";
export type CasePath = "criminal" | "highcourt";
export type CourtType = "supreme" | "highcourt" | "district" | "other";
export type FilingStatus = "drafting" | "filing" | "filed";
export type ReportingStatusKind = "pending" | "success" | "conflict";
export type OcrStatus = "pending" | "processing" | "processed" | "failed";

export interface IDocument {
  label: string;
  url: string;
  uploadedBy: mongoose.Types.ObjectId;
  uploadedAt: Date;
  ocrStatus: OcrStatus;
  ocrText?: string;
  ocrProcessedAt?: Date;
}

export interface IDiaryEntry {
  date: Date;
  findings: string;
  writtenBy: mongoose.Types.ObjectId;
}

export interface IWitness {
  name: string;
  depositionUrl?: string;
  deposedAt?: Date;
}

export interface IHighCourtStep {
  filed: boolean;
  filedAt?: Date;
  doc?: IDocument;
  notes?: string;
}

/** Intake-time facts gathered when the case is first reported. Modelled on
 *  the original Janman "Case Enquiry" Google Form so social workers receive
 *  the same structured information they used to collect on paper. */
export interface IEnquiry {
  filerName?: string;
  filerPhone?: string;
  relationshipWithVictim?: string;
  victimName?: string;
  victimAddress?: string;
  /** Phone / email for the victim or a relative the lawyer can call. Often
   *  different from `filerPhone` when a paralegal or NGO worker is filing. */
  victimContact?: string;
  /** What the victim feels happened — orthogonal to the legal procedure
   *  (`caseType`). Multi-select from `lib/case-issues.ts`. */
  issues?: string[];
  accusedNames?: string;
  accusedCount?: number;
  factsOfTheCase?: string;
  firNumber?: string;
  policeStation?: string;
  placeOfOccurrence?: string;
  incidentDateTime?: Date;
}

/** Audit log entry — one row per mutation made to the case. Multiple
 *  people work on a single case (community → social worker → lawyer →
 *  director); the log answers "who did what when" without needing to
 *  diff two versions of the document. */
export interface IAuditEntry {
  /** Stable action key — e.g. "stage_advance", "stage_revert", "diary_added",
   *  "doc_uploaded", "appearance_logged", "status_changed", "metadata_updated". */
  action: string;
  /** Human-readable summary the UI renders verbatim. e.g.
   *  "Marked Chargesheet Filed done", "Uploaded FIR.pdf to FIR Document",
   *  "Status changed: Open → Pending". */
  summary: string;
  by: mongoose.Types.ObjectId;
  /** Cached role at the time of the action, so we can render audit rows
   *  without a join. Populated from session.role on the server. */
  byRole?: string;
  at: Date;
}

/** Subject of the case — the three angles the litigation team writes down
 *  early to keep the case strategy crisp. Captured at creation time and
 *  editable later from the case detail page. */
export interface ICaseSubject {
  /** Court they — the line the other side is taking. */
  courtThey?: string;
  /** Our points — our reading / arguments. */
  ourPoints?: string;
  /** Why we believe we have a case. */
  reason?: string;
}

/** Point of contact for the case — the person the team rings about this matter
 *  (the litigant, a relative, a paralegal). Captured at creation, editable from
 *  the case detail page. */
export interface ICasePointOfContact {
  name?: string;
  phone?: string;
  address?: string;
}

/** Parties on either side. Stored as arrays so a multi-petitioner / multi-
 *  respondent matter ("Rishabh, Shashwat & Yatharth vs Parle, Britannia &
 *  ITC") is captured exactly. The display title (`caseTitle` / `partyTitle`)
 *  is derived from these on the client side at creation. */
export interface ICaseParties {
  petitioners: string[];
  respondents: string[];
}

/** Registry-side reporting — when the petition is filed but a number is
 *  still pending. Lets the dashboard warn before defect-cure deadlines. */
export interface IReportingStatus {
  status: ReportingStatusKind;
  /** Defect note from the registry — only set when status === "conflict". */
  defectNote?: string;
  /** Last date by which the defect must be cured. */
  defectDeadline?: Date;
}

/** A single court appearance entry. Mirrors the Janman District Legal
 *  Fellowship Court Appearance Google Form so litigation members can record
 *  per-hearing notes without leaving the app. */
export interface ICourtAppearance {
  date: Date;
  currentStatus?: string;
  dailyOrderBrief: string;
  lastHearingDate?: Date;
  nextHearingDate?: Date;
  remarks?: string;
  loggedBy: mongoose.Types.ObjectId;
  loggedAt: Date;
}

export interface ICase extends Document {
  caseTitle: string;
  caseNumber: string;
  status: CaseStatus;
  path: CasePath;
  /** The real-world FILING date of the matter — editable, distinct from
   *  createdAt (when the record was entered into Janman). Shown as "Filed" on
   *  the case page and used as the workflow tree's root date. */
  filedDate?: Date;
  /** PRIVATE case — visible ONLY to the litigation member who created it.
   *  No intake gate applies (it's the lawyer's own confidential matter) and it
   *  never appears in any other user's lists, calendars or reports. */
  isPrivate?: boolean;
  /** The NGO project/grant this case is filed under (e.g. DLF, GBV). Drives
   *  which fund expenses on the case draw down. */
  project?: mongoose.Types.ObjectId;
  /** The funding phase within that project the case belongs to. */
  projectPhase?: string;
  /** eCourts-style short code (e.g. "WP(C)", "FIR", "MACT", "POCSO"). */
  caseType?: string;
  /** District the matter is registered in (one of the Janman fellowship
   *  districts — Araria, Bhagalpur, Katihar, Kishanganj, Patna, Purnia). */
  district?: string;
  /** Court-side cause title — "Plaintiff vs Defendant" — distinct from the
   *  internal `caseTitle` which is a one-line description. */
  causeTitle?: string;
  /** Court's own case / registration number (e.g. "GR 123/2026"). Distinct
   *  from `caseNumber` which is the internal Janman tracker (JMI-…). */
  courtCaseNumber?: string;
  /** Name of the court where the matter is pending (e.g. "CJM Court, Patna",
   *  "Sessions Court, Purnia", "Patna High Court"). */
  courtName?: string;
  /** IPC / BNS / special-act sections charged. Free text since real-world
   *  charge sheets list multiple acts in inconsistent formats. */
  relevantSections?: string;
  /** Bail status + accused-appearance status, mirroring the District Legal
   *  Fellow Case Management form's combined field. Free-text on purpose. */
  bailAndAppearanceStatus?: string;
  /** Stage of the case (pre-trial, evidence, arguments, judgment, appeal). */
  stage?: string;
  /** Whether compensation has been awarded / disbursed in this matter. Free
   *  text so the lawyer can capture amount, status, and date in one line. */
  compensationStatus?: string;
  /** When the case was finalised via the "Mark as Disposed / Completed"
   *  action (status → Disposal). Lets the UI surface a completion date and
   *  separates a deliberately-completed matter from a stale Pending one. */
  disposedAt?: Date;
  /** Optional one-line note on how the matter ended — e.g. "mutual
   *  settlement between parties", "compromise petition filed". */
  disposalReason?: string;

  /** Court taxonomy — supreme / highcourt / district / other. Drives which
   *  picker the create form uses and which numbering hint we show. */
  courtType?: CourtType;
  /** Indian state the court is located in. Required for "district" type
   *  (drives the district-court dropdown), optional otherwise. */
  state?: string;
  /** Parties of record. Display title is derived from these. */
  parties?: ICaseParties;
  /** Subject of the case — strategic notes the team agrees on early. */
  subject?: ICaseSubject;
  /** Who to contact about this case (name / phone / address). */
  pointOfContact?: ICasePointOfContact;
  /** External e-Courts / SC services link, if any. */
  eCourtLink?: string;
  /** Filing status — meaningful when the case has been drafted / submitted
   *  but doesn't yet have a court-assigned number. */
  filingStatus?: FilingStatus;
  /** Registry scrutiny outcome — captured separately from filingStatus so
   *  we can warn on defect deadlines without losing the broader state. */
  reportingStatus?: IReportingStatus;
  /** Court-escalation history: a case can move up the hierarchy
   *  (subordinate → High Court → Supreme Court). Each entry records one move;
   *  the case's current location is `courtType` / `courtName` (kept in sync
   *  with the latest entry's destination). */
  escalations?: {
    fromCourtType?: CourtType;
    fromCourtName?: string;
    toCourtType: CourtType;
    toCourtName?: string;
    toState?: string;
    note?: string;
    at: Date;
    by?: mongoose.Types.ObjectId;
  }[];

  community?: mongoose.Types.ObjectId;
  /** The user who first filed / registered this case. Always retains access
   *  to it regardless of role or assignment — visibility is "assigned OR
   *  created". Also one of the roles permitted to delete the case. */
  createdBy?: mongoose.Types.ObjectId;
  /** Lead litigation member (back-compat with single-lawyer rows). New
   *  rows mirror this into `litigationMembers[0]` — readers should prefer
   *  `litigationMembers` and fall back to this when the array is empty. */
  litigationMember?: mongoose.Types.ObjectId;
  /** All litigation members on the matter — supports case sharing across
   *  multiple lawyers. The lead lawyer is always litigationMembers[0]. */
  litigationMembers?: mongoose.Types.ObjectId[];
  socialWorker?: mongoose.Types.ObjectId;
  /** Which of the four workflows this case follows (criminal / family / civil /
   *  writ). Drives which step-tree renders. `path` stays for back-compat
   *  (criminal vs the High-Court render); `flow` is the finer intent. */
  flow?: "criminal" | "family" | "civil" | "writ";
  nextHearingDate?: Date;
  /** The hearing's Google Calendar event id. Lives on `googleEventOwner`'s
   *  primary calendar; every other team member is an attendee (invited by
   *  email), so the hearing lands on each person's own calendar. */
  googleCalendarEventId?: string;
  /** Whose personal calendar hosts the hearing event — the user whose
   *  refresh token we used. Needed to patch/delete the event later. */
  googleEventOwner?: mongoose.Types.ObjectId;
  /** Free-form per-step completion marks for the workflow tree, keyed by the
   *  tree node id (e.g. "invest", "cog", "args"). Lets EVERY step in the
   *  workflow graph be clicked done/undone — including descriptive steps that
   *  have no dedicated typed field. Value is the timestamp it was marked.
   *  Typed steps (firFiled, chargesFramed, each HC step …) still use their own
   *  fields; this map only backs the steps that previously had no store. */
  stageMarks?: Record<string, Date>;
  documents: IDocument[];
  caseDiary: IDiaryEntry[];
  enquiry?: IEnquiry;
  courtAppearances: ICourtAppearance[];
  /** Append-only history of who did what to this case. */
  auditLog: IAuditEntry[];

  /** True when the case was registered for tracking purposes (it was already
   *  underway elsewhere — police station, lower court — when it landed in
   *  Janman). Lets the dashboard separate "we filed this" from "we're
   *  monitoring this". */
  isExistingCase?: boolean;
  /** Where the case is right now in real-world terms — free text entered at
   *  creation ("FIR filed at Patna Bypass PS, awaiting chargesheet"). */
  currentStep?: string;
  /** Free-form notes capturing the history before Janman got involved. */
  existingNotes?: string;

  // Criminal path
  criminalPath?: {
    firFiled: boolean;
    firDoc?: IDocument;
    chargesheetDueDate?: Date;
    chargesheetFiled: boolean;
    chargesheetDate?: Date;
    chargesheetAlertSent: boolean;
    cognizanceOrderDoc?: IDocument;
    chargesFramed: boolean;
    chargeDocs: IDocument[];
    trial: {
      prosecutionWitnesses: IWitness[];
      defenseWitnesses: IWitness[];
      evidenceDocs: IDocument[];
      forensicDocs: IDocument[];
    };
    verdict?: string;
    verdictDate?: Date;
    /** Bail sub-track. A criminal matter — especially one arising from an
     *  FIR — is very often pursued purely to secure bail; once bail is
     *  granted the matter is typically disposed. This is a self-contained
     *  workflow ("a completely different tree") that runs alongside the main
     *  trial track. For dedicated Bail Application (BA / ABA) case types it
     *  IS the case; for an FIR case it sits beside the trial steps. */
    bailTrack?: {
      bailApplied: boolean;
      bailType?: "regular" | "anticipatory" | "interim";
      bailApplicationDate?: Date;
      bailApplicationDoc?: IDocument;
      bailHearingDate?: Date;
      /** Outcome of the bail application. "granted" usually ends the matter. */
      bailDecision?: "granted" | "rejected" | "cancelled";
      bailDecisionDate?: Date;
      bailOrderDoc?: IDocument;
      bailConditions?: string;
    };
  };

  // High Court path
  highCourtPath?: {
    petitionFiled: IHighCourtStep;
    supportingAffidavit: IHighCourtStep;
    admission: IHighCourtStep;
    counterAffidavit: IHighCourtStep;
    rejoinder: IHighCourtStep;
    pleaClose: IHighCourtStep;
    inducement: IHighCourtStep;

    /** High-level High Court stages — the four headline phases the
     *  litigation team tracks. Sit alongside the granular 7-step flow so
     *  the case detail can show both an executive summary and the detail. */
    officeNotes?:    IHighCourtStep;
    argumentsStage?: IHighCourtStep;
    judgements?:     IHighCourtStep;

    /** Named document slots for HC matters. Each maps to a real artefact
     *  on the registry — keeping them as named fields (instead of one
     *  generic blob) lets the UI render distinct upload buttons + the case
     *  audit log carry meaningful labels. */
    mainPetitionDoc?:    IDocument;
    counterAffidavitDocs: IDocument[];
    rejoinderDocs:       IDocument[];
    notesOfArgumentsDoc?: IDocument;
    /** "List of dates" is a chronological timeline the HC team builds up
     *  during the matter; each entry is a date, a one-line label, and an
     *  optional supporting document. */
    listOfDates: { _id?: mongoose.Types.ObjectId; date: Date; label: string; addedBy: mongoose.Types.ObjectId; addedAt: Date; doc?: IDocument }[];
    orderDocs: IDocument[];
  };

  /** Pinned strategy / "cheatcode" notes the team writes on the case
   *  workflow — e.g. "police negligence visible from para 7 of FIR".
   *  Author can edit / delete; everyone with case access can reply. */
  caseComments?: ICaseComment[];
}

/** A single pinned comment on the case workflow. Replies are first-class
 *  but flat (no nested threading) — keeps the UI digestible. */
export interface ICaseComment {
  _id?: mongoose.Types.ObjectId;
  text: string;
  by:     mongoose.Types.ObjectId;
  byName: string;     // cached so a deleted user's name still renders
  byRole?: string;
  pinned?: boolean;   // shown floating on the workflow graph when true
  createdAt: Date;
  editedAt?: Date;
  replies: {
    _id?: mongoose.Types.ObjectId;
    text: string;
    by:     mongoose.Types.ObjectId;
    byName: string;
    byRole?: string;
    createdAt: Date;
    editedAt?: Date;
  }[];
}

const documentSchema = new Schema<IDocument>(
  {
    label: { type: String, required: true },
    url: { type: String, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    uploadedAt: { type: Date, default: Date.now },
    ocrStatus: {
      type: String,
      enum: ["pending", "processing", "processed", "failed"],
      default: "pending",
    },
    ocrText: String,
    ocrProcessedAt: Date,
  },
  { _id: true }
);

const diaryEntrySchema = new Schema<IDiaryEntry>(
  {
    date: { type: Date, required: true },
    findings: { type: String, required: true },
    writtenBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { _id: true }
);

const witnessSchema = new Schema<IWitness>(
  {
    name: { type: String, required: true },
    depositionUrl: String,
    deposedAt: Date,
  },
  { _id: true }
);

const enquirySchema = new Schema<IEnquiry>(
  {
    filerName: { type: String, trim: true },
    filerPhone: { type: String, trim: true },
    relationshipWithVictim: { type: String, trim: true },
    victimName: { type: String, trim: true },
    victimAddress: { type: String, trim: true },
    victimContact: { type: String, trim: true },
    issues: { type: [String], default: undefined },
    accusedNames: { type: String, trim: true },
    accusedCount: { type: Number, min: 0 },
    factsOfTheCase: { type: String, trim: true },
    firNumber: { type: String, trim: true },
    policeStation: { type: String, trim: true },
    placeOfOccurrence: { type: String, trim: true },
    incidentDateTime: Date,
  },
  { _id: false }
);

const partiesSchema = new Schema<ICaseParties>(
  {
    petitioners: { type: [String], default: [] },
    respondents: { type: [String], default: [] },
  },
  { _id: false }
);

const subjectSchema = new Schema<ICaseSubject>(
  {
    courtThey: { type: String, trim: true },
    ourPoints: { type: String, trim: true },
    reason:    { type: String, trim: true },
  },
  { _id: false }
);

const pointOfContactSchema = new Schema<ICasePointOfContact>(
  {
    name:    { type: String, trim: true },
    phone:   { type: String, trim: true },
    address: { type: String, trim: true },
  },
  { _id: false }
);

const reportingStatusSchema = new Schema<IReportingStatus>(
  {
    status:         { type: String, enum: ["pending", "success", "conflict"], required: true },
    defectNote:     { type: String, trim: true },
    defectDeadline: Date,
  },
  { _id: false }
);

const courtAppearanceSchema = new Schema<ICourtAppearance>(
  {
    date: { type: Date, required: true },
    currentStatus: { type: String, trim: true },
    dailyOrderBrief: { type: String, required: true, trim: true },
    lastHearingDate: Date,
    nextHearingDate: Date,
    remarks: { type: String, trim: true },
    loggedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    loggedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const auditEntrySchema = new Schema<IAuditEntry>(
  {
    action:  { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    by:      { type: Schema.Types.ObjectId, ref: "User", required: true },
    byRole:  { type: String, trim: true },
    at:      { type: Date, default: Date.now },
  },
  { _id: true }
);

const highCourtStepSchema = new Schema<IHighCourtStep>(
  {
    filed: { type: Boolean, default: false },
    filedAt: Date,
    doc: documentSchema,
    notes: String,
  },
  { _id: false }
);

const criminalPathSchema = new Schema(
  {
    firFiled: { type: Boolean, default: false },
    firDoc: documentSchema,
    chargesheetDueDate: Date,
    chargesheetFiled: { type: Boolean, default: false },
    chargesheetDate: Date,
    chargesheetAlertSent: { type: Boolean, default: false },
    cognizanceOrderDoc: documentSchema,
    chargesFramed: { type: Boolean, default: false },
    chargeDocs: [documentSchema],
    trial: {
      prosecutionWitnesses: [witnessSchema],
      defenseWitnesses: [witnessSchema],
      evidenceDocs: [documentSchema],
      forensicDocs: [documentSchema],
    },
    verdict: String,
    verdictDate: Date,
    bailTrack: {
      bailApplied: { type: Boolean, default: false },
      bailType: { type: String, enum: ["regular", "anticipatory", "interim"] },
      bailApplicationDate: Date,
      bailApplicationDoc: documentSchema,
      bailHearingDate: Date,
      bailDecision: { type: String, enum: ["granted", "rejected", "cancelled"] },
      bailDecisionDate: Date,
      bailOrderDoc: documentSchema,
      bailConditions: String,
    },
  },
  { _id: false }
);

const listOfDatesEntrySchema = new Schema(
  {
    date:    { type: Date, required: true },
    label:   { type: String, required: true, trim: true, maxlength: 280 },
    addedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    addedAt: { type: Date, default: Date.now },
    doc:     documentSchema,
  },
  { _id: true }
);

const commentReplySchema = new Schema(
  {
    text:      { type: String, required: true, trim: true, maxlength: 2000 },
    by:        { type: Schema.Types.ObjectId, ref: "User", required: true },
    byName:    { type: String, required: true },
    byRole:    String,
    createdAt: { type: Date, default: Date.now },
    editedAt:  Date,
  },
  { _id: true }
);

const caseCommentSchema = new Schema<ICaseComment>(
  {
    text:      { type: String, required: true, trim: true, maxlength: 2000 },
    by:        { type: Schema.Types.ObjectId, ref: "User", required: true },
    byName:    { type: String, required: true },
    byRole:    String,
    pinned:    { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    editedAt:  Date,
    replies:   { type: [commentReplySchema], default: [] },
  },
  { _id: true }
);

const highCourtPathSchema = new Schema(
  {
    petitionFiled: highCourtStepSchema,
    supportingAffidavit: highCourtStepSchema,
    admission: highCourtStepSchema,
    counterAffidavit: highCourtStepSchema,
    rejoinder: highCourtStepSchema,
    pleaClose: highCourtStepSchema,
    inducement: highCourtStepSchema,

    // Headline 4-stage HC tracker (additive — sits alongside the granular
    // 7-step flow above so existing data + UI keep working).
    officeNotes:    highCourtStepSchema,
    argumentsStage: highCourtStepSchema,
    judgements:     highCourtStepSchema,

    // Named document slots — preferred over the generic `documents[]` for
    // HC matters since the case page needs distinct upload buttons + the
    // audit log needs meaningful labels.
    mainPetitionDoc:      documentSchema,
    counterAffidavitDocs: { type: [documentSchema], default: [] },
    rejoinderDocs:        { type: [documentSchema], default: [] },
    notesOfArgumentsDoc:  documentSchema,
    listOfDates:          { type: [listOfDatesEntrySchema], default: [] },
    orderDocs:            { type: [documentSchema], default: [] },
  },
  { _id: false }
);

const caseSchema = new Schema<ICase>(
  {
    caseTitle: { type: String, required: true },
    caseNumber: { type: String, required: true, unique: true },
    status: {
      type: String,
      // Legacy + new vocabulary live side-by-side. Old rows stay valid; new
      // rows can use Pending / Disposal / Withdrawn from the new UI.
      enum: ["Open", "Closed", "Escalated", "Pending", "Dismissed", "Disposal", "Withdrawn"],
      default: "Pending",
    },
    path: { type: String, enum: ["criminal", "highcourt"], required: true },
    flow: { type: String, enum: ["criminal", "family", "civil", "writ"] },
    filedDate: Date,
    isPrivate: { type: Boolean, default: false, index: true },
    project: { type: Schema.Types.ObjectId, ref: "Project", index: true },
    projectPhase: { type: String, trim: true },
    caseType: { type: String, trim: true, index: true },
    district: { type: String, trim: true, index: true },
    causeTitle: { type: String, trim: true },
    courtCaseNumber: { type: String, trim: true, index: true },
    courtName: { type: String, trim: true },
    relevantSections: { type: String, trim: true },
    bailAndAppearanceStatus: { type: String, trim: true },
    stage: { type: String, trim: true },
    compensationStatus: { type: String, trim: true },
    // Set by the "Mark as Disposed / Completed" action (status → Disposal).
    disposedAt: Date,
    disposalReason: { type: String, trim: true },

    courtType: {
      type: String,
      enum: ["supreme", "highcourt", "district", "other"],
      index: true,
    },
    state: { type: String, trim: true, index: true },
    escalations: {
      type: [
        new Schema(
          {
            fromCourtType: { type: String, enum: ["supreme", "highcourt", "district", "other"] },
            fromCourtName: String,
            toCourtType: { type: String, enum: ["supreme", "highcourt", "district", "other"], required: true },
            toCourtName: String,
            toState: String,
            note: { type: String, trim: true },
            at: { type: Date, default: Date.now },
            by: { type: Schema.Types.ObjectId, ref: "User" },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    parties: partiesSchema,
    subject: subjectSchema,
    pointOfContact: pointOfContactSchema,
    eCourtLink: { type: String, trim: true },
    filingStatus: { type: String, enum: ["drafting", "filing", "filed"] },
    reportingStatus: reportingStatusSchema,

    // Optional — a staff member can register a case before the community
    // member is on the system; the beneficiary can be linked later.
    community: { type: Schema.Types.ObjectId, ref: "User" },
    /** Who created the case. Retains visibility + may delete it. */
    createdBy: { type: Schema.Types.ObjectId, ref: "User", index: true },
    /** Lead litigation member (back-compat). New rows mirror
     *  litigationMembers[0] into this field too so legacy queries keep working. */
    litigationMember:  { type: Schema.Types.ObjectId, ref: "User" },
    /** All assigned litigation members. Visibility queries should prefer
     *  this array; fall back to litigationMember when empty for old rows. */
    litigationMembers: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    socialWorker: { type: Schema.Types.ObjectId, ref: "User" },
    nextHearingDate: Date,
    googleCalendarEventId: String,
    googleEventOwner: { type: Schema.Types.ObjectId, ref: "User" },
    // Free-form per-step completion marks for the workflow tree, keyed by node
    // id. Mixed so any step id can be ticked without a schema change.
    stageMarks: { type: Schema.Types.Mixed, default: {} },
    documents: [documentSchema],
    caseDiary: [diaryEntrySchema],
    enquiry: enquirySchema,
    courtAppearances: { type: [courtAppearanceSchema], default: [] },
    auditLog: { type: [auditEntrySchema], default: [] },
    isExistingCase: { type: Boolean, default: false, index: true },
    currentStep:    { type: String, trim: true },
    existingNotes:  { type: String, trim: true },
    criminalPath: criminalPathSchema,
    highCourtPath: highCourtPathSchema,
    caseComments: { type: [caseCommentSchema], default: [] },
  },
  { timestamps: true }
);

// Indexes
caseSchema.index({ status: 1 });
caseSchema.index({ community: 1 });
caseSchema.index({ litigationMember: 1, status: 1 });
caseSchema.index({ litigationMembers: 1, status: 1 });
caseSchema.index({ nextHearingDate: 1 });
caseSchema.index({ "documents.ocrStatus": 1 });
caseSchema.index({
  "criminalPath.chargesheetFiled": 1,
  "criminalPath.chargesheetAlertSent": 1,
  "criminalPath.chargesheetDueDate": 1,
});

// In dev, drop the cached model on hot reload so schema edits actually take
// effect without a manual server restart. Mirrors the same pattern in User.ts.
if (process.env.NODE_ENV !== "production" && mongoose.models.Case) {
  mongoose.deleteModel("Case");
}

// Archive instead of destroy: hides archived rows from every query (lib/soft-delete).
caseSchema.plugin(softDelete);

const Case: Model<ICase> =
  mongoose.models.Case ?? mongoose.model<ICase>("Case", caseSchema);

export default Case;
