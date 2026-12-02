import MessageCard from "../../../../../../DesignSystem/MessageCard";

/**
 * "Needs more data" notice for analysis widgets: the component works, the data can't support the computation.
 * Informational tone on purpose, so it doesn't read as a crash.
 */
export default function DataNotice({ message }) {
  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0.5rem",
      }}
    >
      {/* Widgets can be narrow: no icon and tight padding keep the text readable. */}
      <MessageCard
        variant="information"
        message={message}
        showIcon={false}
        style={{ maxWidth: "520px", padding: "10px 12px" }}
      />
    </div>
  );
}
