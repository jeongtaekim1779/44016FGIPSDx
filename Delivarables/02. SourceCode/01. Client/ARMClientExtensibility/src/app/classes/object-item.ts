export class ObjectItem {
  public constructor(
    public obid: string,
    public name: string,
    public config: Array<string>
  ) {
    this.name = this.name || "";
  }
}
