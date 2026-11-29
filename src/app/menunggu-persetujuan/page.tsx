"use client";

import Image from "next/image";
import { FlowBack } from "@/components/flow-back";
import { PendingVerification } from "@/components/pending-verification";

/**
 * Membership waiting for a coordinator to activate it.
 *
 * Same photograph, wash and waves as the on-ramp, because this is still part of
 * arrival: the person has a verified number and nothing to do but wait. The card
 * carries the whole message.
 */
export default function PendingPage() {
  return (
    <main className="ramp role-screen">
      <Image
        src="/brand/role-bg.jpg"
        alt=""
        fill
        priority
        sizes="(max-width: 640px) 100vw, 480px"
        className="role-bg"
      />
      <div className="role-wash" aria-hidden="true" />

      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 220 180"
        fill="none"
        className="role-wave role-wave-top"
      >
        <path d="M55 0C75 65 135 95 220 105V0H55Z" fill="#63C755" fillOpacity="0.35" />
        <path d="M135 0C140 55 175 110 220 135V0H135Z" fill="#8BE075" fillOpacity="0.35" />
      </svg>

      <div className="role-content">
       <div className="auth-back-row"><FlowBack fallback="/" className="auth-back" /></div>
        <PendingVerification variant="membership" />
      </div>

      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 400 110"
        preserveAspectRatio="none"
        className="role-wave role-wave-bottom"
      >
        <path d="M0 55C95 45 165 95 265 65C325 47 368 25 400 20V110H0V55Z" fill="#7CD469" fillOpacity="0.65" />
        <path d="M0 95C85 105 175 95 265 55C320 30 365 25 400 32V110H0V95Z" fill="#0D6E2E" />
      </svg>
    </main>
  );
}
