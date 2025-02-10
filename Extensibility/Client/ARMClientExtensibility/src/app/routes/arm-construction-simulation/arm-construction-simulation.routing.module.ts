import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMConstructionSimulationComponent } from "./arm-construction-simulation.component";

const routes: Routes = [{ path: "", component: ARMConstructionSimulationComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMConstructionSimulationRoutingModule {}
