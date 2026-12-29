/** The same keys and the same number of entries, with any words in them. */
export type Shape<T> = T extends string ? string : { readonly [K in keyof T]: Shape<T[K]> };
