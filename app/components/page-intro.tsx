/** Plain-language explanation shown under a page heading, for people new to the app. */
export default function PageIntro({ what, how }: { what: string; how: string }) {
  return (
    <div className="page-intro">
      <p><strong>What is this?</strong> {what}</p>
      <p><strong>How does it work?</strong> {how}</p>
    </div>
  );
}
