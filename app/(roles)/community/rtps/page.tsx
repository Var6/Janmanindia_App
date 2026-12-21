import { redirect } from "next/navigation";

/** The static RTPS content moved into lib/scheme-guides.ts and is rendered as
 *  the Guides tab of /schemes. Old links and bookmarks land there. */
export default function RtpsPage() {
  redirect("/schemes/guides");
}
