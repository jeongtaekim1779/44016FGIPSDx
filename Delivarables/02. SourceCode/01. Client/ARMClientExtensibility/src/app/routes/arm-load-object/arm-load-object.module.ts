import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMLoadObjectComponent } from "./arm-load-object.component";
import { ARMLoadObjectRoutingModule } from "./arm-load-object.routing.module";

import { TreeViewModule } from "@progress/kendo-angular-treeview";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
import { FormsModule } from "@angular/forms";
import { DialogsModule } from "@progress/kendo-angular-dialog";
import { UploadsModule } from "@progress/kendo-angular-upload";
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ProgressBarModule } from "@progress/kendo-angular-progressbar";
import { DropDownsModule } from "@progress/kendo-angular-dropdowns";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMLoadObjectRoutingModule, CommonModule, TreeViewModule, ButtonsModule, FormsModule, DialogsModule, UploadsModule, GridModule, ExcelModule, ProgressBarModule, DropDownsModule],
  declarations: [ARMLoadObjectComponent]
})
export class ARMLoadObjectModule {}
