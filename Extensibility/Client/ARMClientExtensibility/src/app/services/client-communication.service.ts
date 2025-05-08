import { Injectable } from "@angular/core";
import { MessageService } from "primeng/api";
import { from, Observable } from "rxjs";

import { IContextInfo } from "../interfaces/icontext-info";
import { ObjectItem } from "../classes/object-item";

/**
 * Contains all logic to securely communicate with the web client.
 * This file should not be changed manually.
 * This file is subject to change in future updates.
 *
 */
@Injectable()
export class ClientCommunicationService {
  public initialized = false;

  private client: any;

  constructor(private messageService: MessageService) {}

  public initialize(clientURL: string): void {
    if (window.self === window.top) {
      throw new Error("Application must be hosted in Web Client");
    }

    const url: string = new URL(clientURL).origin;
    postRobot.CONFIG.LOG_LEVEL = "error";
    this.client = postRobot.client({ window: parent, domain: url });
    this.initialized = true;
  }
  /**
   * Retrieves the contextual information from the web client
   * This will be the selected object(s) if any and coresponding contextual information
   *
   */
  public getContextInformation(): Observable<IContextInfo> {
    return from(
      Promise.resolve(
        this.client.send("init").then((x: MessageEvent) => {
          return x.data;
        })
      )
    );
  }
  /**
   * Shows the loading indicator
   * The loading indicator will be shown when the external application is loaded and will need to be manually turned off
   *
   */
  public showLoadingIndicator(show: boolean): void {
    this.client.send("loading", show).catch((e) => {
      this.messageService.add({
        severity: "error",
        summary: "Error",
        detail: e,
        sticky: true
      });
    });
  }
  /**
   * Adds an item to the action menu
   *
   */
  public openActionMenu(obid: string, name: string, config: Array<string>, open: boolean = true): void {
    return this.client.send("actionMenu", { obid, name, config, open }).catch((e) => {
      this.messageService.add({
        severity: "error",
        summary: "Error",
        detail: e,
        sticky: true
      });
    });
  }

  public addItemsToActionMenu(objects: Array<ObjectItem>, open: boolean = true): void {
    return this.client.send("actionMenu", { objects, open }).catch((e) => {
      this.messageService.add({
        severity: "error",
        summary: "Error",
        detail: e,
        sticky: true,
      });
    });
  }
  /**
   * Handles token information for communicating with the SPF web services
   *
   */
  public getToken(): Observable<string> {
    return from(
      Promise.resolve(
        this.client.send("getToken").then((x) => {
          return x.data;
        })
      )
    );
  }

  public showMessage(message: string) {
    this.messageService.add({
      severity: "info",
      summary: "Info",
      detail: message,
      sticky: false
    });
  }
}
