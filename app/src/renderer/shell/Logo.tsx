/** The CosmioCraft cube: three faces of one block, lit from the top left. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2 21 7 12 12 3 7z" fill="#6fe0a0" />
      <path d="M3 7l9 5v10l-9-5z" fill="#3fcb7e" />
      <path d="M21 7l-9 5v10l9-5z" fill="#24834f" />
    </svg>
  );
}
