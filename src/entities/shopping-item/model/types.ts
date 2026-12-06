export type ShoppingDetails = {
  title: string;
  meta: string;
};

export type ShoppingItem = ShoppingDetails & {
  id: number;
  done: boolean;
};
