import type { StructureTool } from "../../store/slices/workspaceSlice";

export function StructureToolIcon({ tool }: { tool: StructureTool }) {
  switch (tool) {
    case "select":
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M4.5 3.5L15.5 9.5L10.4 11.2L8.6 16.3L4.5 3.5Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "pan":
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M10 3V17M3 10H17M10 3L7.5 5.5M10 3L12.5 5.5M10 17L7.5 14.5M10 17L12.5 14.5M3 10L5.5 7.5M3 10L5.5 12.5M17 10L14.5 7.5M17 10L14.5 12.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "wall":
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M4.5 15.5L15.5 4.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="4.5" cy="15.5" r="2" fill="currentColor" />
          <circle cx="15.5" cy="4.5" r="2" fill="currentColor" />
        </svg>
      );
    case "door":
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M4 16H16M6 16V4.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M6 4.5C11.2 4.5 15.5 8.8 15.5 14"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="2.5 2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "window":
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect
            x="3.5"
            y="5"
            width="13"
            height="10"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path d="M10 5V15M3.5 10H16.5" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case "passage":
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M3.5 10H7M13 10H16.5M7 6.5V13.5M13 6.5V13.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M8.5 10H11.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="1.5 1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "calibrate":
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M3.5 13L13 3.5L16.5 7L7 16.5L3.5 13Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 8L10 9.5M11 5.5L12.5 7M6 10.5L7.5 12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
