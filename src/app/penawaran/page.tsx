"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BabyCarriage, Basket, BowlFood, CalendarBlank, Camera, Info, Package, Plus, Trash } from "@phosphor-icons/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Action } from "@/components/action";
import { Notice, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";
import { useNeedCardLabels } from "@/lib/client/labels";

type OfferStatus = "OPEN" | "MATCHED" | "CLOSED" | "EXPIRED";
type TabKey = "aktif" | "disalurkan" | "dibatalkan" | "kedaluwarsa";

interface Offer {
  id: string;
  summary: string;
  quantityText: string;
  availableUntil: string;
  dropOffNote: string | null;
  status: OfferStatus;
  isOwner: boolean;
  hasPhoto: boolean;
}

const schema = z.object({
  summary: z.string().min(1).max(200),
  quantityText: z.string().min(1).max(80),
  availableUntil: z.string().min(1),
  dropOffNote: z.string().max(200),
});
type Values = z.infer<typeof schema>;

const STATUS_TAB: Record<OfferStatus, TabKey> = {
  OPEN: "aktif",
  MATCHED: "disalurkan",
  CLOSED: "dibatalkan",
  EXPIRED: "kedaluwarsa",
};

const STATUS_MESSAGE: Record<OfferStatus, "statusActive" | "statusGiven" | "statusCancelled" | "statusExpired"> = {
  OPEN: "statusActive",
  MATCHED: "statusGiven",
  CLOSED: "statusCancelled",
  EXPIRED: "statusExpired",
};
// Older boards carried raw test wording in offer summaries. Map only the
// known legacy values; a real resident's own text is never rewritten.
const LEGACY_SUMMARY: Record<string, string> = {
  "uji foto": "Paket sembako",
  "(simulasi)": "Paket sembako",
  "uji foto (simulasi)": "Paket sembako",
};

/**
 * A browse-and-manage screen, not a composer.
 *
 * The header carries the single entry action; the form appears in a modal only
 * when asked for, so scanning the cards never competes with filling them in.
 */
export default function OffersPage() {
  const t = useTranslations("pages.offers");
  const l = useTranslations("labels");
  const labels = useNeedCardLabels();
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const offers = useSWR<{ items: Offer[] }>(
    communityId ? `/api/offers?communityId=${communityId}` : null,
    fetcher,
  );
  const [tab, setTab] = useState<TabKey>("aktif");
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { summary: "", quantityText: "", availableUntil: "", dropOffNote: "" },
  });

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  const items = useMemo(() => offers.data?.items ?? [], [offers.data]);
  const counts = useMemo(
    () => ({
      aktif: items.filter((item) => STATUS_TAB[item.status] === "aktif").length,
      disalurkan: items.filter((item) => STATUS_TAB[item.status] === "disalurkan").length,
      dibatalkan: items.filter((item) => STATUS_TAB[item.status] === "dibatalkan").length,
      kedaluwarsa: items.filter((item) => STATUS_TAB[item.status] === "kedaluwarsa").length,
    }),
    [items],
  );
  const visible = items.filter((item) => STATUS_TAB[item.status] === tab);

  const submit = handleSubmit(async (values) => {
    setError("");
    if (!communityId) return;
    const body = new FormData();
    body.set("communityId", communityId);
    body.set("summary", values.summary);
    body.set("quantityText", values.quantityText);
    body.set("availableUntil", new Date(values.availableUntil).toISOString());
    body.set("dropOffNote", values.dropOffNote ?? "");
    if (photo) body.set("photo", photo);
    const response = await fetch("/api/offers", { method: "POST", body });
    if (!response.ok) {
      setError(t("failed"));
      return;
    }
    reset();
    setPhoto(null);
    setPhotoPreview("");
    setModalOpen(false);
    setNotice(t("newOffer"));
    await offers.mutate();
  });

  async function cancelOffer(id: string) {
    setError("");
    const response = await fetch(`/api/offers/${id}`, { method: "PATCH" });
    if (!response.ok) {
      setError(t("cancelFailed"));
      return;
    }
    await offers.mutate();
  }

  function offerIcon(summary: string) {
    const lower = summary.toLocaleLowerCase("id-ID");
    if (lower.includes("sembako") || lower.includes("beras")) return Basket;
    if (lower.includes("bayi") || lower.includes("susu")) return BabyCarriage;
    if (lower.includes("masak") || lower.includes("porsi")) return BowlFood;
    return Package;
  }

  return (
    <main className="offer-page">
      <header className="offer-header-wrap">
        <div className="offer-header-top">
          <div className="offer-header-text">
            <h1>{t("pageTitle")}</h1>
            <p>{t("subtitle")}</p>
          </div>
          <div className="offer-header-art">
            <Image src="/brand/offer-box-header.png" alt="" width={92} height={82} />
          </div>
        </div>

        <button type="button" className="offer-cta" style={{ height: "auto", minHeight: 48 }} onClick={() => setModalOpen(true)}>
          <Plus size={20} weight="bold" aria-hidden="true" />
          {t("offerCta")}
        </button>

        <div className="offer-tabs" role="tablist" aria-label={t("pageTitle")}>
          {(
            [
              ["aktif", t("tabActive"), counts.aktif],
              ["disalurkan", t("tabGiven"), counts.disalurkan],
              ["dibatalkan", t("tabCancelled"), counts.dibatalkan],
              ["kedaluwarsa", t("tabExpired"), counts.kedaluwarsa],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`offer-tab${tab === key ? " active" : ""}`}
              onClick={() => setTab(key)}
            >
              {label} ({count})
            </button>
          ))}
        </div>
      </header>

      <div className="offer-body">
        {error ? <Notice>{error}</Notice> : null}
        {notice ? <p className="offer-notice" role="status">{notice}</p> : null}

        {!offers.error && visible.length === 0 ? (
          <div className="offer-empty">{t("emptyTab")}</div>
        ) : (
          <ul className="offer-list">
            {visible.map((offer) => (
              <li key={offer.id} className="offer-card">
                <div className="offer-card-top">
                  <div className="offer-thumb">
                    {(() => { const Icon = offerIcon(offer.summary); return <Icon size={38} weight="duotone" className="offer-thumb-icon" aria-hidden="true" />; })()}
                    {offer.hasPhoto ? (
                      <span className="offer-thumb-photo" aria-hidden="true">
                        <Camera size={11} weight="fill" />
                      </span>
                    ) : null}
                  </div>
                  <div className="offer-info">
                    <div className="offer-title-row">
                      <h2>{LEGACY_SUMMARY[offer.summary] ?? offer.summary}</h2>
                      <span className={`offer-status ${STATUS_TAB[offer.status]}`} style={offer.status === "EXPIRED" ? { background: "#eff2f0", color: "#3e4c44" } : undefined}>
                        {t(STATUS_MESSAGE[offer.status])}
                      </span>
                    </div>
                    <p className="offer-desc">{offer.dropOffNote}</p>

                    <div className="offer-meta">
                      <span className="offer-meta-item">
                        {offer.quantityText.includes("porsi") ? (
                        <BowlFood size={15} weight="regular" className="offer-meta-ic" aria-hidden="true" />
                      ) : (
                        <Package size={15} weight="regular" className="offer-meta-ic" aria-hidden="true" />
                      )}
                        {offer.quantityText}
                      </span>
                      <span className="offer-meta-item">
                        <CalendarBlank size={15} weight="regular" className="offer-meta-ic" aria-hidden="true" />
                        {labels.dateText(offer.availableUntil)}
                      </span>
                    </div>

                  </div>
                </div>
                {offer.isOwner && offer.status === "OPEN" ? (
                  <div className="offer-actions">
                    <button type="button" className="offer-action cancel" onClick={() => void cancelOffer(offer.id)}>
                      <Trash size={15} weight="regular" aria-hidden="true" />
                      {t("cancel")}
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <section className="offer-callout">
          <Info size={20} weight="regular" className="offer-callout-ic" aria-hidden="true" />
          <div>
            <strong>{t("processTitle")}</strong>
            <p>{t("processBody")}</p>
          </div>
        </section>
      </div>

      {modalOpen ? (
        <div className="offer-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div
            className="offer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="offer-form-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="offer-modal-head">
              <div>
                <h2 id="offer-form-title">{t("formTitle")}</h2>
                <p className="offer-modal-subtitle">{t("formSubtitle")}</p>
              </div>
              <button type="button" className="offer-modal-close" aria-label={t("close")} onClick={() => setModalOpen(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <form onSubmit={submit} className="offer-modal-form" noValidate>
              <section className="offer-modal-section" aria-labelledby="offer-section-item">
                <h3 id="offer-section-item" className="offer-modal-section-title">{t("formItemTitle")}</h3>
                <TextField
                  id="summary"
                  label={l("summary")}
                  placeholder={t("formSummaryPlaceholder")}
                  error={errors.summary ? t("formSummaryError") : undefined}
                  {...register("summary")}
                />
                <TextField
                  id="quantityText"
                  label={l("quantity")}
                  placeholder={t("formQuantityPlaceholder")}
                  error={errors.quantityText ? t("formQuantityError") : undefined}
                  {...register("quantityText")}
                />
              </section>

              <section className="offer-modal-section" aria-labelledby="offer-section-handover">
                <h3 id="offer-section-handover" className="offer-modal-section-title">{t("formHandoverTitle")}</h3>
                <TextField
                  id="availableUntil"
                  label={l("availableUntil")}
                  type="datetime-local"
                  error={errors.availableUntil ? t("formUntilError") : undefined}
                  {...register("availableUntil")}
                />
                <TextField
                  id="dropOffNote"
                  label={t("formNote")}
                  placeholder={t("formNotePlaceholder")}
                  {...register("dropOffNote")}
                />
                <label className="offer-photo-field" htmlFor="offer-photo">
                  <span>{t("photoLabel")}</span>
                  <input
                    id="offer-photo"
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setPhoto(file);
                      setPhotoPreview(file ? URL.createObjectURL(file) : "");
                    }}
                  />
                  <span className="offer-photo-pick">{photo?.name ?? t("photoPick")}</span>
                  {photoPreview ? (
                    // A blob URL has no server to optimise; the file is already local.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoPreview} alt={t("photoPreviewAlt")} />
                  ) : null}
                </label>
              </section>

              {error ? <Notice>{error}</Notice> : null}
              <Action type="submit" tone="primary" size="lg" disabled={isSubmitting}>
                <span className="form-submit-icon" aria-hidden="true" />
                {isSubmitting ? t("saving") : t("save")}
              </Action>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}
