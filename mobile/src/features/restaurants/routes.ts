// Chi tiết quán và món nằm trong stack của tab Khám phá (app/student/(discover)/).
export const shopHref = (shopId: string) => `/student/restaurants/${shopId}` as const;
export const dishHref = (shopId: string, dishId: string) =>
  `/student/restaurants/${shopId}/dishes/${dishId}` as const;
