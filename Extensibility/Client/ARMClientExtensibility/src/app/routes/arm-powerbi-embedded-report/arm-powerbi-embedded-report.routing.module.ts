import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMPowerbiEmbeddedReportComponent } from "./arm-powerbi-embedded-report.component";

const routes: Routes = [{ path: "", component: ARMPowerbiEmbeddedReportComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMPowerbiEmbeddedReportRoutingModule {}
