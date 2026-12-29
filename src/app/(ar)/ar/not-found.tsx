import { Missing } from "@/components/sections/missing";

/** Only for a page that calls notFound() itself. Wrong addresses get global-not-found. */
export default function NotFound() {
  return <Missing langs={["ar"]} />;
}
