/** Core data model. Everything here is plain, serialisable data. */

export type NodeId = string;
export type Side = "left" | "right";

export interface MindNode {
  id: NodeId;
  text: string;
  parentId: NodeId | null;
  children: NodeId[];
  collapsed: boolean;
  /** Branch colour; inherited by descendants when unset. */
  color?: string;
  /** Only meaningful for first-level children: which side of the root they grow on. */
  side?: Side;
  /** Free-form note shown in the inspector. */
  note?: string;
}

/** A cross-link between two nodes that are not parent and child. */
export interface CrossLink {
  id: string;
  from: NodeId;
  to: NodeId;
  label?: string;
}

export interface MindMap {
  version: 1;
  id: string;
  title: string;
  rootId: NodeId;
  nodes: Record<NodeId, MindNode>;
  links: CrossLink[];
  createdAt: string;
  updatedAt: string;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlacedNode extends Box {
  id: NodeId;
  depth: number;
  side: Side | "center";
  color: string;
}
