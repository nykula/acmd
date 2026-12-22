import { VNode } from "inferno";

type Component<T> =
  (new (props: T) => { render(): VNode }) | ((props: T) => VNode);

type Widget<T> = new (...args: any[]) => { unref: any } & T;

export function h<T>(
  component: Component<T> | Widget<T>,
  children?: Array<VNode | null>,
): VNode;

export function h<T>(
  component: Component<T> | Widget<T>,
  props: Partial<
    T & {
      key: number | string;
      orientation: number; // FIXME: Box recognized as Component, not Widget?
      ref: any;
    }
  >,
  children?: VNode | Array<VNode | null>,
): VNode;

// FIXME
export function h(tag: "file-observable", props: any): VNode;

// FIXME
export function h(tag: "list-store", props: any, children: Array<VNode>): VNode;

export function h(tag: "stub-box", children: Array<VNode | null>): VNode;

export function h(
  tag: "stub",
  props: any,
  children?: Array<VNode | null>,
): VNode;
