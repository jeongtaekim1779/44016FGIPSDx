import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMInconsistencyReportComponent } from "./arm-inconsistency-report.component";

const routes: Routes = [{ path: "", component: ARMInconsistencyReportComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMInconsistencyReportRoutingModule {}
