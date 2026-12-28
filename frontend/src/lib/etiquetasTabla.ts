/**
 * En pantallas pequeñas cada fila de una tabla se muestra como tarjeta (ver adaptable.css) y cada celda
 * necesita el nombre de su columna. Copia el texto de cada <th> al atributo data-label de sus celdas,
 * así ninguna pantalla tiene que repetir las etiquetas a mano.
 */
export function etiquetarTablas(raiz: ParentNode): void {
  raiz.querySelectorAll<HTMLTableElement>('table.clean-table').forEach((tabla) => {
    const titulos = Array.from(tabla.querySelectorAll('thead th')).map((th) => th.textContent?.trim() ?? '')
    tabla.querySelectorAll('tbody tr').forEach((fila) => {
      Array.from(fila.children).forEach((celda, i) => {
        const titulo = titulos[i] ?? ''
        if (celda.getAttribute('data-label') !== titulo) celda.setAttribute('data-label', titulo)
      })
    })
  })
}

/** Etiqueta las tablas ahora y cada vez que cambie el contenido. Devuelve la función para dejar de observar. */
export function observarTablas(raiz: HTMLElement): () => void {
  etiquetarTablas(raiz)
  const obs = new MutationObserver(() => etiquetarTablas(raiz))
  obs.observe(raiz, { childList: true, subtree: true })
  return () => obs.disconnect()
}
