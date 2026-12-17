declare module "whatwg-url" {
  export class URL {
    constructor(url: string, base?: string);
    readonly href: string;
    readonly hostname: string;
    readonly username: string;
    readonly password: string;
  }
}
