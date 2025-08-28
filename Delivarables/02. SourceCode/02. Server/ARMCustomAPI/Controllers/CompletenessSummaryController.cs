using ARMCustomAPI.Data;
using ARMCustomAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class CompletenessSummaryController : ControllerBase
    {
        private readonly ILogger<CompletenessSummaryController> _logger;
        private readonly CompletenessDataService _completenessDataService;

        public CompletenessSummaryController(ILogger<CompletenessSummaryController> logger, CompletenessDataService completenessDataService)
        {
            _logger = logger;
            _completenessDataService = completenessDataService;
        }

        [Authorize]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_TAG_COMPLETENESS_SUMMARY>>> GetAllData()
        {
            var data = await _completenessDataService.GetCompletenessSummary();
            return Ok(data);
        }
    }
}
