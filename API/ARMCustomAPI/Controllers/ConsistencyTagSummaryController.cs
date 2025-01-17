using ARMCustomAPI.Data;
using ARMCustomAPI.Services;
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
    public class ConsistencyTagSummaryController : ControllerBase
    {
        private readonly ILogger<ConsistencyTagSummaryController> _logger;
        private readonly IConsistencyDataService _consistencyDataService;

        public ConsistencyTagSummaryController(ILogger<ConsistencyTagSummaryController> logger, IConsistencyDataService consistencyDataService)
        {
            _logger = logger;
            _consistencyDataService = consistencyDataService;
        }

        [HttpGet]
        public async Task<ActionResult<List<FGIP_CONSISTENCY_TAG_SUMMARY>>> GetAllData()
        {
            var data = await _consistencyDataService.GetConsistencyTagSummary();
            return Ok(data);
        }
    }
}
