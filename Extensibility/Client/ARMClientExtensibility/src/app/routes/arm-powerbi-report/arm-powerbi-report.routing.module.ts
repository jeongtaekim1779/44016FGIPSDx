import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMPowerbiReportComponent } from "./arm-powerbi-report.component";

const routes: Routes = [{ path: "", component: ARMPowerbiReportComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMPowerbiReportRoutingModule {}
