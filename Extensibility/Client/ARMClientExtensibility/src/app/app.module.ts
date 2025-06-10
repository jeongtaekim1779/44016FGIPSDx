import { HTTP_INTERCEPTORS, HttpClientModule } from "@angular/common/http";
import { NgModule } from "@angular/core";
import { BrowserModule } from "@angular/platform-browser";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import { MessageService } from "primeng/api";
import { ToastModule } from "primeng/toast";

import { AppComponent } from "./app.component";
import { AppRoutingModule } from "./app.routing.module";
import { TokenInterceptor } from "./interceptors/token.interceptor";
import { ClientCommunicationService } from "./services/client-communication.service";
import { SettingsService } from "./services/settings.service";
import { TreeViewModule } from '@progress/kendo-angular-treeview';
import { ButtonsModule } from '@progress/kendo-angular-buttons';
import { DialogsModule } from '@progress/kendo-angular-dialog';
import { UploadsModule } from '@progress/kendo-angular-upload';
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ProgressBarModule } from '@progress/kendo-angular-progressbar';
import { ChartsModule } from '@progress/kendo-angular-charts';
import { DropDownsModule } from '@progress/kendo-angular-dropdowns';
import { NotificationModule } from '@progress/kendo-angular-notification';
import { ToolBarModule } from '@progress/kendo-angular-toolbar';
import { IconsModule } from '@progress/kendo-angular-icons';
import { GanttModule } from '@progress/kendo-angular-gantt';


/**
 * The main module for the application.
 * Add modules here that will be used through out the application
 *
 */
@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, BrowserAnimationsModule, HttpClientModule, ToastModule, AppRoutingModule, TreeViewModule, ButtonsModule, DialogsModule, UploadsModule, GridModule, ExcelModule, ProgressBarModule, ChartsModule, DropDownsModule, NotificationModule, ToolBarModule, IconsModule, GanttModule ],
  providers: [
    ClientCommunicationService,
    MessageService,
    SettingsService,
    {
      provide: HTTP_INTERCEPTORS,
      useClass: TokenInterceptor,
      multi: true
    }
  ],
  bootstrap: [AppComponent]
})
export class AppModule {}
