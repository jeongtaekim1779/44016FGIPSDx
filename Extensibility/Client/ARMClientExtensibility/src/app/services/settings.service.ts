import { HttpClient, HttpHeaders } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";

import { ISettings } from "../interfaces/isettings";

@Injectable()
export class SettingsService {
  public settings: ISettings;

  constructor(private httpClient: HttpClient) {}
  /**
   * Reads the settings file.
   * noAuth header added so it does not attempt to get a token, as it is not needed here.
   *
   */
  public getSettings(): Observable<ISettings> {
    return this.httpClient.get<ISettings>("./settings.json", {
      headers: new HttpHeaders({ noAuth: "noAuth" })
    });
  }
}
