import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMInconsistencyReportComponent } from "./arm-inconsistency-report.component";
import { ARMInconsistencyReportRoutingModule } from "./arm-inconsistency-report.routing.module";

import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ChartsModule } from '@progress/kendo-angular-charts';
import { DialogModule } from "@progress/kendo-angular-dialog";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
import { TextBoxComponent } from "@progress/kendo-angular-inputs";
import { ReactiveFormsModule } from '@angular/forms';
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMInconsistencyReportRoutingModule, CommonModule, GridModule, ExcelModule, ChartsModule, DialogModule, ButtonsModule, TextBoxComponent, ReactiveFormsModule ],
  declarations: [ARMInconsistencyReportComponent]
})
export class ARMInconsistencyReportModule {}
