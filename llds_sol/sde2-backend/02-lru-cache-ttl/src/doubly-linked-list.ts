export class ListNode<K, V> {
  readonly key: K;
  value: V;
  expiresAtMs: number;
  prev: ListNode<K, V> | null = null;
  next: ListNode<K, V> | null = null;

  constructor(key: K, value: V, expiresAtMs: number) {
    this.key = key;
    this.value = value;
    this.expiresAtMs = expiresAtMs;
  }
}

/** Most recently used at the head, least recently used at the tail. Every operation is O(1). */
export class DoublyLinkedList<K, V> {
  private head: ListNode<K, V> | null = null;
  private last: ListNode<K, V> | null = null;

  get tail(): ListNode<K, V> | null {
    return this.last;
  }

  addToHead(node: ListNode<K, V>): void {
    node.prev = null;
    node.next = this.head;
    if (this.head) this.head.prev = node;
    else this.last = node;
    this.head = node;
  }

  remove(node: ListNode<K, V>): void {
    if (node.prev) node.prev.next = node.next;
    else this.head = node.next;
    if (node.next) node.next.prev = node.prev;
    else this.last = node.prev;
    node.prev = null;
    node.next = null;
  }

  moveToHead(node: ListNode<K, V>): void {
    this.remove(node);
    this.addToHead(node);
  }
}
