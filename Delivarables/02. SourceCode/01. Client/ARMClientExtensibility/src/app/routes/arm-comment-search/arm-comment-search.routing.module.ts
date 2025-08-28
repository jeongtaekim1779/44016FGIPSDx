import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMCommentSearchComponent } from "./arm-comment-search.component";

const routes: Routes = [{ path: "", component: ARMCommentSearchComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMCommentSearchRoutingModule {}
