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
    public class ConsistencySummaryController : ControllerBase
    {
        private readonly ILogger<ConsistencySummaryController> _logger;
        private readonly ConsistencyDataService _consistencyDataService;

        public ConsistencySummaryController(ILogger<ConsistencySummaryController> logger, ConsistencyDataService consistencyDataService)
        {
            _logger = logger;
            _consistencyDataService = consistencyDataService;
        }

        [Authorize]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_TAG_CONSISTENCY_SUMMARY>>> GetAllData()
        {
            var data = await _consistencyDataService.GetConsistencySummary();
            return Ok(data);
        }
    }
}
