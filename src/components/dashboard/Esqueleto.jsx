export default function Esqueleto({ altura = 120, linha = false }) {
  if (linha) return <div className="esqueleto esqueleto--linha" aria-hidden="true" />;
  return <div className="esqueleto" style={{ height: altura }} aria-hidden="true" />;
}
