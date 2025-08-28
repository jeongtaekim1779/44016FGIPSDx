import { Injectable } from "@angular/core";
import { Observable, ReplaySubject } from "rxjs";

@Injectable({
  providedIn: "root"
})
export class DynamicLoaderService {
  private loadedScripts: { [name: string]: ReplaySubject<void> } = {};
  private loadedStyles: { [name: string]: ReplaySubject<void> } = {};

  // Use this method to load global scripts lazily
  // to load newer module types use dynamic import()
  // Using this should be the exception
  public lazyLoadGlobalScript(bundleName: string): Observable<void> {
    if (this.loadedScripts[bundleName]) {
      return this.loadedScripts[bundleName].asObservable();
    }

    this.loadedScripts[bundleName] = new ReplaySubject();

    const script: HTMLScriptElement = document.createElement("script");
    script.type = "text/javascript";
    script.src = bundleName;
    script.onload = () => {
      this.loadedScripts[bundleName].next();
      this.loadedScripts[bundleName].complete();
    };
    script.onerror = (err: any) => {
      this.loadedScripts[bundleName].error(err);
      this.loadedScripts[bundleName].complete();
    };

    document.body.appendChild(script);

    return this.loadedScripts[bundleName].asObservable();
  }

  // Use this method to lazily load css files
  // Using this should be the exception
  public lazyLoadGlobalCss(bundleName: string): Observable<any> {
    if (this.loadedStyles[bundleName]) {
      return this.loadedStyles[bundleName].asObservable();
    }

    this.loadedStyles[bundleName] = new ReplaySubject();

    const link: HTMLLinkElement = document.createElement("link");
    link.rel = "stylesheet";
    link.href = bundleName;
    link.type = "text/css";
    document.head.appendChild(link);

    this.loadedStyles[bundleName].next();
    this.loadedStyles[bundleName].complete();

    return this.loadedStyles[bundleName].asObservable();
  }
}
