import { IConfigInfo } from "./iconfig-info";
import { IParamInfo } from "./iparam-info";

export interface IContextInfo {
  clientURL: string; // new in update 20
  params: IParamInfo;
  configs: IConfigInfo;
}
