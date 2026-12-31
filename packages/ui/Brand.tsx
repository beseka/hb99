export function Brand({ href = '/' }: { href?: string }) {
  return (
    <a href={href} className="wordmark" aria-label="Mandala Up ana sayfa">
      <img src="/mark.svg" alt="" width="37" height="37" />
      Mandala Up
    </a>
  )
}
