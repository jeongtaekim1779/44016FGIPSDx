import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMTemplateManagementComponent } from "./arm-template-magement.component";
import { ARMTemplateManagementRoutingModule } from "./arm-template-magement.routing.module";

import { TreeViewModule } from "@progress/kendo-angular-treeview";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
import { FormsModule } from "@angular/forms";
import { DialogsModule } from "@progress/kendo-angular-dialog";
import { UploadsModule } from "@progress/kendo-angular-upload";
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { SVGIconModule } from '@progress/kendo-angular-icons';
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMTemplateManagementRoutingModule, CommonModule, TreeViewModule, ButtonsModule, FormsModule, DialogsModule, UploadsModule, GridModule, ExcelModule, SVGIconModule],
  declarations: [ARMTemplateManagementComponent]
})
export class ARMTemplateManagementModule {}
