export function Brand({ href = '/' }: { href?: string }) {
  return (
    <a href={href} className="wordmark" aria-label="Mandala ana sayfa">
      <img src="/mark.svg" alt="" width="37" height="37" />
      Mandala
    </a>
  )
}
