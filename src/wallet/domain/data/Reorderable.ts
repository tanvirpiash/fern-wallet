export interface Reorderable {
  getItemOrderNum(): number;

  withNewOrderNum(newOrderNum: number): Reorderable;
}
