import React from "react";
import { reducedMotion } from "../hooks/useMotion";

// Coordonnées relatives pour ignorer les déplacements de la page et du bandeau.
function positions(list) {
  const box = list.getBoundingClientRect();
  return new Map(Array.from(list.children, node => {
    const rect = node.getBoundingClientRect();
    return [node, { x: rect.left + rect.width / 2 - box.left, y: rect.top - box.top }];
  }));
}

export class RankingMotion extends React.Component {
  list = React.createRef();
  moves = new Map();

  filtersChanged(previous) {
    return previous.mode !== this.props.mode || previous.range !== this.props.range;
  }

  // La mesure avant mutation inclut le mouvement en cours si on reclique vite.
  getSnapshotBeforeUpdate(previous) {
    if (!this.filtersChanged(previous) || reducedMotion() || !this.list.current.animate) return null;
    return positions(this.list.current);
  }

  componentDidUpdate(previous, state, before) {
    if (!this.filtersChanged(previous)) return;
    this.stop();
    if (!before) return;
    for (const [node, current] of positions(this.list.current)) {
      const old = before.get(node);
      const x = old ? old.x - current.x : 0;
      const y = old ? old.y - current.y : 10;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      const move = node.animate([
        { transform: `translate(${x}px, ${y}px)`, opacity: old ? 1 : 0 },
        { opacity: old ? .55 : .8, offset: .45 },
        { transform: "translate(0, 0)", opacity: 1 },
      ], { duration: 420, easing: "cubic-bezier(.22,.7,.25,1)" });
      this.moves.set(node, move);
      move.onfinish = () => this.moves.delete(node);
    }
  }

  stop() {
    this.moves.forEach(move => move.cancel());
    this.moves.clear();
  }

  componentWillUnmount() {
    this.stop();
  }

  render() {
    return <div ref={this.list} className={this.props.className}>{this.props.children}</div>;
  }
}
