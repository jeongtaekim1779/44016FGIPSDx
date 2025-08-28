import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARM5DDashboardComponent } from "./arm-5d-dashboard.component";
import { ARM5DDashboardRoutingModule } from "./arm-5d-dashboard.routing.module";

import { LabelModule } from "@progress/kendo-angular-label";
import { DropDownsModule } from "@progress/kendo-angular-dropdowns";
import { ExcelModule, GridModule } from "@progress/kendo-angular-grid";
import { LayoutModule } from "@progress/kendo-angular-layout";
import { ChartModule, KENDO_CHARTS } from "@progress/kendo-angular-charts";
import { ButtonModule } from "@progress/kendo-angular-buttons";
import { FormsModule } from "@angular/forms";

/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARM5DDashboardRoutingModule, CommonModule, GridModule, DropDownsModule, LabelModule, LayoutModule, ChartModule, ExcelModule, ButtonModule, FormsModule],
  declarations: [ARM5DDashboardComponent]
})
export class ARM5DDashboardModule {}
